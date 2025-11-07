import Web3 from 'web3';
import AccessControlContract from '../build/contracts/AccessControlContract.json';
import PatientContract from '../build/contracts/PatientContract.json';
import DoctorContract from '../build/contracts/DoctorContract.json';
import LabContract from '../build/contracts/LabContract.json';
import InsuranceContract from '../build/contracts/InsuranceContract.json';

// Initialize Web3 and contracts
let web3;
let contracts = {
  accessControl: null,
  patientContract: null,
  doctorContract: null,
  labContract: null,
  insuranceContract: null
};

// Contract deployment status
let contractsDeployed = false;

/**
 * Initializes Web3 and all smart contracts
 * @returns {Promise<Object>} Initialized Web3 instance and contracts
 */
export const initWeb3 = async () => {
  try {
    // Modern dapp browsers (MetaMask, etc.)
    if (window.ethereum) {
      web3 = new Web3(window.ethereum);
      
      // Request account access if needed
      await window.ethereum.request({ method: 'eth_requestAccounts' });
      
      // Handle chain changes
      window.ethereum.on('chainChanged', (chainId) => {
        window.location.reload();
      });
      
      // Handle account changes
      window.ethereum.on('accountsChanged', (accounts) => {
        window.location.reload();
      });
    }
    // Legacy dapp browsers
    else if (window.web3) {
      web3 = new Web3(window.web3.currentProvider);
    }
    // Non-dapp browsers (fallback to local Ganache)
    else {
      console.warn('Non-Ethereum browser detected. Falling back to local Ganache.');
      const provider = new Web3.providers.HttpProvider('http://localhost:8545');
      web3 = new Web3(provider);
    }

    // Get network ID
    const networkId = await web3.eth.net.getId();
    
    // Initialize contracts with enhanced error handling
    contracts.accessControl = await initContract(AccessControlContract, networkId);
    contracts.patientContract = await initContract(PatientContract, networkId, contracts.accessControl.options.address);
    contracts.doctorContract = await initContract(DoctorContract, networkId, contracts.accessControl.options.address);
    contracts.labContract = await initContract(LabContract, networkId, contracts.accessControl.options.address);
    contracts.insuranceContract = await initContract(InsuranceContract, networkId, contracts.accessControl.options.address);

    contractsDeployed = true;
    
    return {
      web3,
      contracts
    };
  } catch (error) {
    console.error("Error initializing Web3 and contracts:", error);
    throw new Error(`Failed to initialize application: ${error.message}`);
  }
};

/**
 * Helper function to initialize a contract with error handling
 * @param {Object} contractJson - The contract JSON artifact
 * @param {number} networkId - The network ID
 * @param {string} [dependencyAddress] - Optional dependency contract address
 * @returns {Contract} Initialized Web3 contract instance
 */
const initContract = async (contractJson, networkId, dependencyAddress = null) => {
  if (!contractJson.networks[networkId]) {
    throw new Error(`Contract ${contractJson.contractName} not deployed on network ${networkId}`);
  }

  const contract = new web3.eth.Contract(
    contractJson.abi,
    contractJson.networks[networkId].address
  );

  // Verify contract dependencies if needed
  if (dependencyAddress) {
    try {
      const actualDependency = await contract.methods.accessControl().call();
      if (actualDependency.toLowerCase() !== dependencyAddress.toLowerCase()) {
        console.warn(`Contract dependency mismatch for ${contractJson.contractName}`);
      }
    } catch (err) {
      console.warn(`Could not verify dependency for ${contractJson.contractName}: ${err.message}`);
    }
  }

  return contract;
};

/**
 * Checks if contracts are properly initialized
 * @returns {boolean} True if contracts are deployed
 */
export const areContractsDeployed = () => contractsDeployed;

/**
 * Gets the initialized Web3 instance
 * @returns {Web3} Web3 instance
 */
export const getWeb3 = () => {
  if (!web3) throw new Error("Web3 not initialized");
  return web3;
};

/**
 * Gets all initialized contracts
 * @returns {Object} All contract instances
 */
export const getAllContracts = () => {
  if (!contractsDeployed) throw new Error("Contracts not initialized");
  return contracts;
};

/**
 * Gets a specific contract by name
 * @param {string} contractName - Name of the contract ('accessControl', 'patientContract', etc.)
 * @returns {Contract} The requested contract instance
 */
export const getContract = (contractName) => {
  if (!contractsDeployed) throw new Error("Contracts not initialized");
  if (!contracts[contractName]) throw new Error(`Contract ${contractName} not found`);
  return contracts[contractName];
};

/**
 * Gets the current active account
 * @returns {Promise<string>} Current account address
 */
export const getCurrentAccount = async () => {
  if (!web3) throw new Error("Web3 not initialized");
  const accounts = await web3.eth.getAccounts();
  if (accounts.length === 0) throw new Error("No accounts available");
  return accounts[0];
};

/**
 * Gets the network ID
 * @returns {Promise<number>} Current network ID
 */
export const getNetworkId = async () => {
  if (!web3) throw new Error("Web3 not initialized");
  return await web3.eth.net.getId();
};

/**
 * Gets the contract addresses
 * @returns {Object} Addresses of all deployed contracts
 */
export const getContractAddresses = () => {
  if (!contractsDeployed) throw new Error("Contracts not initialized");
  return {
    accessControl: contracts.accessControl.options.address,
    patientContract: contracts.patientContract.options.address,
    doctorContract: contracts.doctorContract.options.address,
    labContract: contracts.labContract.options.address,
    insuranceContract: contracts.insuranceContract.options.address
  };
};
