import axios from 'axios';

const PINATA_API_KEY = process.env.REACT_APP_PINATA_API_KEY;
const PINATA_SECRET_API_KEY = process.env.REACT_APP_PINATA_SECRET_API_KEY;
const PINATA_GATEWAY = 'https://lavender-far-camel-453.mypinata.cloud';

export const uploadMedicalRecordToIPFS = async (file, metadata = {}) => {
  if (!file) throw new Error("No file provided");

  const formData = new FormData();
  formData.append("file", file);

  const pinataMetadata = {
    name: file.name,
    keyvalues: {
      ...metadata,
      uploadTimestamp: Date.now(),
      fileType: file.type,
      fileSize: file.size,
      healthcareSystem: "BlockchainHealth"
    }
  };
  
  formData.append("pinataMetadata", JSON.stringify(pinataMetadata));

  try {
    const response = await axios.post(
      "https://api.pinata.cloud/pinning/pinFileToIPFS",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
          pinata_api_key: PINATA_API_KEY,
          pinata_secret_api_key: PINATA_SECRET_API_KEY,
        },
        maxContentLength: Infinity,
        maxBodyLength: Infinity
      }
    );

    return {
      ipfsHash: response.data.IpfsHash,
      timestamp: Date.now(),
      gatewayUrl: `${PINATA_GATEWAY}/ipfs/${response.data.IpfsHash}`
    };
  } catch (error) {
    console.error("Error uploading to IPFS:", error);
    throw error;
  }
};

export const fetchFromIPFS = async (ipfsHash, responseType = 'json') => {
  if (!ipfsHash) throw new Error("No IPFS hash provided");

  try {
    const response = await axios.get(`${PINATA_GATEWAY}/ipfs/${ipfsHash}`, {
      responseType: responseType,
      timeout: 30000
    });
    return response.data;
  } catch (error) {
    console.error(`Error fetching from IPFS:`, error);
    throw error;
  }
};

export const getIPFSMetadata = async (ipfsHash) => {
  if (!ipfsHash) throw new Error("No IPFS hash provided");

  try {
    const response = await axios.get(
      `https://api.pinata.cloud/data/pinList?hashContains=${ipfsHash}`,
      {
        headers: {
          pinata_api_key: PINATA_API_KEY,
          pinata_secret_api_key: PINATA_SECRET_API_KEY,
        }
      }
    );
    
    if (response.data.count === 0) throw new Error("No metadata found");
    
    return response.data.rows[0].metadata;
  } catch (error) {
    console.error("Error fetching metadata:", error);
    throw error;
  }
};