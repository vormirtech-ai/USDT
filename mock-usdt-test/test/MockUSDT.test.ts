import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-toolbox/network-helpers";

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
});
