import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-toolbox/network-helpers";

describe("MockUSDT", function () {
  const INITIAL_SUPPLY = ethers.parseUnits("1000000", 6); // 1,000,000 mUSDT

  async function deployFixture() {
    const [deployer, alice, bob] = await ethers.getSigners();
    const token = await ethers.deployContract("MockUSDT", [INITIAL_SUPPLY]);
    await token.waitForDeployment();
    return { token, deployer, alice, bob };
  }

  describe("Metadata", function () {
    it("has the correct name, symbol and decimals", async function () {
      const { token } = await loadFixture(deployFixture);
      expect(await token.name()).to.equal("Mock Tether USD");
      expect(await token.symbol()).to.equal("mUSDT");
      expect(await token.decimals()).to.equal(6n);
    });

    it("mints the initial supply to the deployer", async function () {
      const { token, deployer } = await loadFixture(deployFixture);
      expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY);
      expect(await token.balanceOf(deployer.address)).to.equal(INITIAL_SUPPLY);
    });
  });

  describe("Minting", function () {
    it("increases the target balance and total supply", async function () {
      const { token, alice } = await loadFixture(deployFixture);
      const amount = ethers.parseUnits("500", 6);
      await expect(token.mint(alice.address, amount))
        .to.emit(token, "Transfer")
        .withArgs(ethers.ZeroAddress, alice.address, amount);
      expect(await token.balanceOf(alice.address)).to.equal(amount);
      expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY + amount);
    });

    it("can be called by any account (test token)", async function () {
      const { token, alice, bob } = await loadFixture(deployFixture);
      const amount = ethers.parseUnits("42", 6);
      await token.connect(alice).mint(bob.address, amount);
      expect(await token.balanceOf(bob.address)).to.equal(amount);
    });

    it("reverts when minting to the zero address", async function () {
      const { token } = await loadFixture(deployFixture);
      await expect(token.mint(ethers.ZeroAddress, 1n))
        .to.be.revertedWithCustomError(token, "ERC20InvalidReceiver")
        .withArgs(ethers.ZeroAddress);
    });
  });

  describe("Transfers", function () {
    it("moves tokens between two accounts", async function () {
      const { token, deployer, alice } = await loadFixture(deployFixture);
      const amount = ethers.parseUnits("100", 6);
      await expect(token.transfer(alice.address, amount)).to.changeTokenBalances(
        token,
        [deployer, alice],
        [-amount, amount]
      );
    });

    it("reverts when transferring more than the balance", async function () {
      const { token, alice, bob } = await loadFixture(deployFixture);
      const balance = ethers.parseUnits("10", 6);
      await token.mint(alice.address, balance);
      const tooMuch = balance + 1n;
      await expect(token.connect(alice).transfer(bob.address, tooMuch))
        .to.be.revertedWithCustomError(token, "ERC20InsufficientBalance")
        .withArgs(alice.address, balance, tooMuch);
      expect(await token.balanceOf(alice.address)).to.equal(balance);
      expect(await token.balanceOf(bob.address)).to.equal(0n);
    });
  });

  describe("30-day expiry", function () {
    const DAY = 24 * 60 * 60;
    const units = (n: string) => ethers.parseUnits(n, 6);

    it("tokens are transferable on day 29", async function () {
      const { token, alice } = await loadFixture(deployFixture);
      await time.increase(29 * DAY);
      await expect(token.transfer(alice.address, units("100"))).to.changeTokenBalance(token, alice, units("100"));
    });

    it("tokens expire after 31 days: balance, supply and transfers", async function () {
      const { token, deployer, alice } = await loadFixture(deployFixture);
      await time.increase(31 * DAY);
      expect(await token.balanceOf(deployer.address)).to.equal(0n);
      expect(await token.totalSupply()).to.equal(0n);
      await expect(token.transfer(alice.address, 1n))
        .to.be.revertedWithCustomError(token, "ERC20InsufficientBalance")
        .withArgs(deployer.address, 0n, 1n);
    });

    it("expires exactly at the first 00:00 UTC at least 30 days after mint", async function () {
      const { token, alice } = await loadFixture(deployFixture);
      await token.mint(alice.address, units("1"));
      const [expiresAt] = await token.balanceDetails(alice.address);
      const mintedAt = BigInt(await time.latest());
      expect(expiresAt.length).to.equal(1);
      expect(expiresAt[0] % BigInt(DAY)).to.equal(0n);
      expect(expiresAt[0] >= mintedAt + BigInt(30 * DAY)).to.equal(true);
      expect(expiresAt[0] < mintedAt + BigInt(31 * DAY)).to.equal(true);

      await time.increaseTo(expiresAt[0] - 1n); // next block lands on expiresAt - 1
      expect(await token.balanceOf(alice.address)).to.equal(units("1"));
      await time.increaseTo(expiresAt[0]);
      expect(await token.balanceOf(alice.address)).to.equal(0n);
    });

    it("received tokens keep their original expiry", async function () {
      const { token, deployer, alice } = await loadFixture(deployFixture);
      await time.increase(20 * DAY);
      await token.transfer(alice.address, units("100"));
      const [aliceExpiry] = await token.balanceDetails(alice.address);
      const [deployerExpiry] = await token.balanceDetails(deployer.address);
      expect(aliceExpiry[0]).to.equal(deployerExpiry[0]);
      await time.increase(11 * DAY); // 31 days after the original mint
      expect(await token.balanceOf(alice.address)).to.equal(0n);
    });

    it("spends the soonest-expiring batch first and keeps newer batches valid", async function () {
      const { token, alice, bob } = await loadFixture(deployFixture);
      await token.mint(alice.address, units("10")); // batch A, day 0
      await time.increase(15 * DAY);
      await token.mint(alice.address, units("20")); // batch B, day 15

      await token.connect(alice).transfer(bob.address, units("15")); // all of A + 5 of B
      const [, aliceAmounts] = await token.balanceDetails(alice.address);
      expect(aliceAmounts.map((a: bigint) => a)).to.deep.equal([units("15")]);
      const [, bobAmounts] = await token.balanceDetails(bob.address);
      expect(bobAmounts.map((a: bigint) => a)).to.deep.equal([units("10"), units("5")]);

      await time.increase(16 * DAY); // A expired, B still valid
      expect(await token.balanceOf(bob.address)).to.equal(units("5"));
      expect(await token.balanceOf(alice.address)).to.equal(units("15"));
      await expect(token.connect(bob).transfer(alice.address, units("6")))
        .to.be.revertedWithCustomError(token, "ERC20InsufficientBalance")
        .withArgs(bob.address, units("5"), units("6"));
    });

    it("transferFrom works within the validity window", async function () {
      const { token, deployer, alice, bob } = await loadFixture(deployFixture);
      await token.approve(alice.address, units("50"));
      await time.increase(10 * DAY);
      await expect(token.connect(alice).transferFrom(deployer.address, bob.address, units("50")))
        .to.changeTokenBalances(token, [deployer, bob], [-units("50"), units("50")]);
    });
  });
});
