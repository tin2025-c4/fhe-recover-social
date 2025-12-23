# Confidential Identity Recovery (Social)

Confidential Identity Recovery (Social) is an innovative solution that empowers users to securely regain access to their digital wallets using their encrypted social network circle, all while ensuring complete anonymity of guardian identities within the realm of **Zama's Fully Homomorphic Encryption technology**. In today’s digital landscape, loss of access to crypto wallets can have devastating consequences, and our platform addresses this critical issue by providing a robust, privacy-preserving recovery mechanism.

## Understanding the Challenge

As cryptocurrency and digital assets gain popularity, ensuring the safety and accessibility of wallets becomes paramount. Users often forget their wallet credentials or lose access due to unforeseen circumstances. Traditional recovery methods can be prone to security risks, exposing sensitive information to potential breaches. This is where our project comes to play, providing a secure and user-friendly approach to wallet recovery.

## The FHE Advantage

Utilizing **Zama's Fully Homomorphic Encryption (FHE)**, our solution allows for a unique identity recovery process that preserves the confidentiality of user data. By leveraging Zama's open-source libraries, such as **Concrete** and the **zama-fhe SDK**, we can implement a system where guardian identities remain anonymous, and recovery paths are executed without revealing any sensitive information. This ensures that users can recover their wallets securely and privately, without the fear of compromising their data.

## Core Functionalities

The Confidential Identity Recovery (Social) platform comes equipped with a range of powerful features designed to enhance user experience and security:

1. **Encrypted Guardian Setup:** Users can designate trusted individuals as guardians. All actions are encrypted, ensuring that their identities remain confidential.
2. **FHE Signature Weight Aggregation:** The system aggregates multiple signatures from guardians to strengthen the recovery process while maintaining anonymity.
3. **Privacy Recovery Path Execution:** Recovery processes are executed in a way that does not expose any sensitive information, ensuring user privacy.
4. **Automated Key Sharding:** Using advanced cryptography, keys are automatically fragmented and stored securely across guardians, mitigating the risk of loss.

## Technology Stack

Our project utilizes a combination of technologies that seamlessly integrate to provide a secure recovery solution:

- **Zama FHE SDK** (zama-fhe SDK)
- **Node.js**
- **Hardhat** or **Foundry** (for smart contract deployment)
- **Solidity** (for smart contract development)
- **React.js** (frontend for user interaction)

## Directory Structure

Below is the structured organization of our project files:
fhe-recover-social/
├── contracts/
│   └── fhe-recover-social.sol
├── src/
│   ├── index.js
│   ├── App.js
│   └── components/
├── scripts/
│   └── deploy.js
├── test/
│   ├── recover.test.js
│   └── guardian.test.js
├── package.json
└── README.md

## Installation Instructions

To set up the Confidential Identity Recovery (Social) project on your local machine, follow these instructions:

1. Ensure you have **Node.js** (version 14 or higher) installed on your system.
2. Make sure to have either **Hardhat** or **Foundry** for smart contract development.
3. Navigate to the project folder you have downloaded.
4. Run the following command to install necessary dependencies:bash
   npm install

Please **DO NOT** use `git clone` or any repository URLs to download this project.

## Build & Run

Once the installation is complete, you can use the following commands to compile, test, and run the project:

### Compile Smart Contracts
To compile the smart contracts, execute:bash
npx hardhat compile

### Run Tests
To ensure everything is functioning correctly, run our test suite:bash
npx hardhat test

### Start the Application
You can launch the application locally to test the recovery process:bash
npm start

## Example Usage

Here’s a brief code snippet demonstrating how to set up a guardian for wallet recovery:javascript
import { setupGuardian } from './src/guardianService';

const userAddress = "0xYourWalletAddress";
const guardianAddresses = ["0xGuardian1", "0xGuardian2"];

async function initGuardianSetup() {
    try {
        const result = await setupGuardian(userAddress, guardianAddresses);
        console.log("Guardian setup successful:", result);
    } catch (error) {
        console.error("Error in guardian setup:", error);
    }
}

initGuardianSetup();

This snippet shows a simple function that allows a user to set up their guardians securely.

## Acknowledgements

**Powered by Zama**: We extend our gratitude to the Zama team for their pioneering work and exceptional open-source tools. Their advancements in Fully Homomorphic Encryption have made it feasible to build confidential blockchain applications like Confidential Identity Recovery (Social), enabling us to protect and empower users globally.