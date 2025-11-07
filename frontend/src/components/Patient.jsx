import React, { useState, useEffect } from "react";
import Web3 from "web3";
import { 
  uploadMedicalRecordToIPFS,
  fetchFromIPFS
} from "../utils/ipfs";
import { 
  initWeb3,
  getContract,
  getCurrentAccount
} from "../utils/web3";
import {
  Container,
  Typography,
  TextField,
  Button,
  Paper,
  Grid,
  Box,
  Alert,
  List,
  ListItem,
  ListItemText,
  Divider,
  CircularProgress,
  Chip
} from "@mui/material";
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';
import ContactPageIcon from '@mui/icons-material/ContactPage';
import RefreshIcon from '@mui/icons-material/Refresh';
import ScienceIcon from '@mui/icons-material/Science';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';

const PatientDashboard = () => {
  const [web3, setWeb3] = useState(null);
  const [account, setAccount] = useState("");
  const [contracts, setContracts] = useState(null);
  const [loading, setLoading] = useState({
    page: true,
    register: false,
    upload: false,
    grantAccess: false,
    fetchingRecords: false,
    grantingLabAccess: false,
    grantingInsuranceAccess: false,
    viewingRecord: false
  });
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Form states
  const [patientForm, setPatientForm] = useState({
    name: "",
    dob: "",
    gender: "",
    physicalAddress: "",
    uniqueId: ""
  });
  const [medicalRecord, setMedicalRecord] = useState({
    file: null,
    description: ""
  });
  const [accessForm, setAccessForm] = useState({
    doctorAddress: "",
    labTechAddress: "",
    insuranceAddress: ""
  });

  // Patient data
  const [patientData, setPatientData] = useState({
    isRegistered: false,
    name: "",
    dob: 0,
    gender: "",
    physicalAddress: "",
    uniqueId: "",
    records: [],
    doctors: [],
    labTechnicians: [],
    insuranceProviders: []
  });

  // Initialize Web3 and contracts
  useEffect(() => {
    const initialize = async () => {
      try {
        const { web3: web3Instance, contracts: contractInstances } = await initWeb3();
        setWeb3(web3Instance);
        setContracts(contractInstances);

        const currentAccount = await getCurrentAccount();
        setAccount(currentAccount);

        // Check if patient is registered
        const patient = await contractInstances.patientContract.methods
          .patients(currentAccount)
          .call();

        if (patient.isRegistered) {
          await loadPatientData(currentAccount, contractInstances);
          // Load access control data
          await loadAuthorizedEntities();
        }

        setLoading(prev => ({ ...prev, page: false }));
      } catch (err) {
        console.error("Initialization error:", err);
        setError(`Initialization failed: ${err.message}`);
        setLoading(prev => ({ ...prev, page: false }));
      }
    };

    initialize();

    // Handle account/chain changes
    if (window.ethereum) {
      const handleAccountsChanged = (accounts) => {
        if (accounts.length > 0) {
          setAccount(accounts[0]);
          loadPatientData(accounts[0], contracts);
        }
      };

      const handleChainChanged = () => window.location.reload();

      window.ethereum.on('accountsChanged', handleAccountsChanged);
      window.ethereum.on('chainChanged', handleChainChanged);

      return () => {
        window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
        window.ethereum.removeListener('chainChanged', handleChainChanged);
      };
    }
  }, []);

  // Safe contract getter with validation
  const getContractSafe = (contractName) => {
    if (!contracts || !contracts[contractName]) {
      throw new Error(`${contractName} contract not initialized`);
    }
    return contracts[contractName];
  };

  // NEW FUNCTION: Load authorized entities from AccessControl
  const loadAuthorizedEntities = async () => {
    try {
      const accessControlContract = getContractSafe('accessControlContract');
      
      // Get all grants for this patient
      const grants = await accessControlContract.methods.getPatientGrants(account).call();
      
      const doctors = [];
      const labTechnicians = [];
      const insuranceProviders = [];

      // Check access for each granted entity
      for (const entity of grants) {
        if (await accessControlContract.methods.hasDoctorAccess(account, entity).call()) {
          doctors.push(entity.toLowerCase());
        }
        if (await accessControlContract.methods.hasLabTechAccess(account, entity).call()) {
          labTechnicians.push(entity.toLowerCase());
        }
        if (await accessControlContract.methods.hasInsuranceAccess(account, entity).call()) {
          insuranceProviders.push(entity.toLowerCase());
        }
      }

      setPatientData(prev => ({
        ...prev,
        doctors: [...new Set(doctors)],
        labTechnicians: [...new Set(labTechnicians)],
        insuranceProviders: [...new Set(insuranceProviders)]
      }));
    } catch (err) {
      console.error("Load authorized entities error:", err);
    }
  };

  // Load patient data with BigInt conversion
  const loadPatientData = async (patientAddress, contracts) => {
    try {
      setLoading(prev => ({ ...prev, page: true }));
      
      const patientContract = contracts?.patientContract || getContractSafe('patientContract');
      
      // Get patient info and convert BigInt
      const patient = await patientContract.methods.patients(patientAddress).call();
      
      // Get records with conversion
      let records = [];
      try {
        records = (await patientContract.methods
          .getMedicalRecords(patientAddress)
          .call({ from: patientAddress })).map(r => r.toString());
      } catch (recordsErr) {
        console.warn("Couldn't load records:", recordsErr.message);
      }

      // NEW: Load authorized entities from AccessControl
      let doctors = [];
      let labTechnicians = [];
      let insuranceProviders = [];

      try {
        await loadAuthorizedEntities();
        // Use current state values
        doctors = patientData.doctors;
        labTechnicians = patientData.labTechnicians; 
        insuranceProviders = patientData.insuranceProviders;
      } catch (accessErr) {
        console.warn("Couldn't load authorized entities:", accessErr.message);
      }

      setPatientData({
        isRegistered: patient.isRegistered,
        name: patient.name,
        dob: Number(patient.dob),
        gender: patient.gender,
        physicalAddress: patient.physicalAddress,
        uniqueId: patient.uniqueId.toString(),
        records,
        doctors: [...new Set(doctors)], // Remove duplicates
        labTechnicians: [...new Set(labTechnicians)], // Remove duplicates
        insuranceProviders: [...new Set(insuranceProviders)] // Remove duplicates
      });
      
      setLoading(prev => ({ ...prev, page: false }));
    } catch (err) {
      console.error("Load patient data error:", err);
      setError(`Failed to load patient data: ${err.message}`);
      setLoading(prev => ({ ...prev, page: false }));
    }
  };

  // Function to specifically fetch medical records
  const fetchMedicalRecords = async () => {
    try {
      setLoading(prev => ({ ...prev, fetchingRecords: true }));
      setError(null);
      
      const patientContract = getContractSafe('patientContract');
      const records = (await patientContract.methods
        .getMedicalRecords(account)
        .call({ from: account })).map(r => r.toString());

      setPatientData(prev => ({
        ...prev,
        records
      }));

      setSuccess("Medical records fetched successfully!");
    } catch (err) {
      console.error("Fetch records error:", err);
      setError(`Failed to fetch records: ${err.message}`);
    } finally {
      setLoading(prev => ({ ...prev, fetchingRecords: false }));
    }
  };

  // Register patient with proper BigInt conversion
  const registerPatient = async () => {
    try {
      setLoading(prev => ({ ...prev, register: true }));
      const patientContract = getContractSafe('patientContract');
      // eslint-disable-next-line no-undef
      const dobTimestamp = BigInt(Math.floor(new Date(patientForm.dob).getTime() / 1000));

      await patientContract.methods.registerPatient(
        patientForm.name,
        dobTimestamp.toString(),
        patientForm.gender || "Not specified",
        patientForm.physicalAddress || "Not specified",
        patientForm.uniqueId.toString()
      ).send({ from: account });

      await loadPatientData(account, contracts);
      setSuccess("Patient registered successfully!");
      setLoading(prev => ({ ...prev, register: false }));
    } catch (err) {
      console.error("Registration error:", err);
      setError(`Registration failed: ${err.reason || err.message}`);
      setLoading(prev => ({ ...prev, register: false }));
    }
  };

  // Upload medical record
  const uploadMedicalRecord = async () => {
    try {
      if (!medicalRecord.file) {
        throw new Error("Please select a file");
      }

      setLoading(prev => ({ ...prev, upload: true }));
      const patientContract = getContractSafe('patientContract');
      
      // Create metadata with uploader information
      const metadata = {
        patientId: patientData.uniqueId,
        description: medicalRecord.description,
        uploadedBy: account,
        timestamp: Date.now().toString(),
        fileType: medicalRecord.file.type,
        fileName: medicalRecord.file.name
      };

      // Upload both file and metadata to IPFS
      const { ipfsHash: fileHash } = await uploadMedicalRecordToIPFS(medicalRecord.file);
      const { ipfsHash: metadataHash } = await uploadMedicalRecordToIPFS(
        new Blob([JSON.stringify(metadata)], { type: 'application/json' })
      );

      // Store the metadata hash on-chain (or you could store both)
      await patientContract.methods
        .addMedicalRecord(metadataHash)
        .send({ from: account });

      await fetchMedicalRecords(); // Refresh records after upload
      setSuccess("Medical record uploaded successfully!");
      setMedicalRecord({ file: null, description: "" });
      setLoading(prev => ({ ...prev, upload: false }));
    } catch (err) {
      console.error("Upload error:", err);
      setError(`Upload failed: ${err.message}`);
      setLoading(prev => ({ ...prev, upload: false }));
    }
  };

  // Grant doctor access - UPDATED VERSION
  const grantDoctorAccess = async () => {
    try {
      if (!accessForm.doctorAddress) {
        throw new Error("Please enter doctor address");
      }
      if (!web3.utils.isAddress(accessForm.doctorAddress)) {
        throw new Error("Invalid Ethereum address");
      }

      setLoading(prev => ({ ...prev, grantAccess: true }));
      
      // Use AccessControlContract directly instead of PatientContract
      const accessControlContract = getContractSafe('accessControlContract');
      
      await accessControlContract.methods.grantDoctorAccess(
        accessForm.doctorAddress
      ).send({ from: account });

      // Reload the authorized doctors list
      await loadAuthorizedEntities();
      
      setSuccess("Doctor access granted successfully!");
      setAccessForm(prev => ({ ...prev, doctorAddress: "" }));
      setLoading(prev => ({ ...prev, grantAccess: false }));
    } catch (err) {
      console.error("Grant access error:", err);
      setError(`Failed to grant doctor access: ${err.reason || err.message}`);
      setLoading(prev => ({ ...prev, grantAccess: false }));
    }
  };

  // Grant lab technician access - UPDATED VERSION
  const grantLabTechAccess = async () => {
    try {
      if (!accessForm.labTechAddress) {
        throw new Error("Please enter lab technician address");
      }
      if (!web3.utils.isAddress(accessForm.labTechAddress)) {
        throw new Error("Invalid Ethereum address");
      }

      setLoading(prev => ({ ...prev, grantingLabAccess: true }));
      
      const accessControlContract = getContractSafe('accessControlContract');
      
      await accessControlContract.methods.grantLabTechAccess(
        accessForm.labTechAddress
      ).send({ from: account });

      await loadAuthorizedEntities();
      setSuccess("Lab technician access granted successfully!");
      setAccessForm(prev => ({ ...prev, labTechAddress: "" }));
      setLoading(prev => ({ ...prev, grantingLabAccess: false }));
    } catch (err) {
      console.error("Grant lab tech access error:", err);
      setError(`Failed to grant lab technician access: ${err.reason || err.message}`);
      setLoading(prev => ({ ...prev, grantingLabAccess: false }));
    }
  };

  // Grant insurance provider access - UPDATED VERSION
  const grantInsuranceAccess = async () => {
    try {
      if (!accessForm.insuranceAddress) {
        throw new Error("Please enter insurance provider address");
      }
      if (!web3.utils.isAddress(accessForm.insuranceAddress)) {
        throw new Error("Invalid Ethereum address");
      }

      setLoading(prev => ({ ...prev, grantingInsuranceAccess: true }));
      
      const accessControlContract = getContractSafe('accessControlContract');
      
      await accessControlContract.methods.grantInsuranceAccess(
        accessForm.insuranceAddress
      ).send({ from: account });

      await loadAuthorizedEntities();
      setSuccess("Insurance provider access granted successfully!");
      setAccessForm(prev => ({ ...prev, insuranceAddress: "" }));
      setLoading(prev => ({ ...prev, grantingInsuranceAccess: false }));
    } catch (err) {
      console.error("Grant insurance access error:", err);
      setError(`Failed to grant insurance access: ${err.reason || err.message}`);
      setLoading(prev => ({ ...prev, grantingInsuranceAccess: false }));
    }
  };

  // View medical record from IPFS with uploader information
  const viewMedicalRecord = async (ipfsHash) => {
    try {
      setLoading(prev => ({ ...prev, viewingRecord: true }));
      
      // Fetch the record from IPFS
      const record = await fetchFromIPFS(ipfsHash);
      
      // Determine if it's a file or metadata
      let recordUrl, metadata;
      if (record instanceof Blob) {
        // If it's a file, we might have separate metadata
        try {
          // Try to fetch metadata (assuming naming convention)
          metadata = await fetchFromIPFS(`${ipfsHash}-metadata`);
        } catch (metaErr) {
          console.warn("No metadata found for this record");
          metadata = {
            description: "No description available",
            uploadedBy: "Unknown",
            timestamp: Date.now()
          };
        }
        recordUrl = URL.createObjectURL(record);
      } else {
        // If it's metadata with file reference
        metadata = record;
        try {
          recordUrl = await fetchFromIPFS(metadata.fileHash || metadata.ipfsHash);
        } catch (fileErr) {
          console.error("Could not fetch file:", fileErr);
          recordUrl = null;
        }
      }

      // Create a modal to display the record info and content
      const uploaderIsPatient = metadata.uploadedBy?.toLowerCase() === account.toLowerCase();
      const uploaderIsLabTech = patientData.labTechnicians.includes(metadata.uploadedBy?.toLowerCase());
      
      let uploaderInfo = "Unknown";
      if (uploaderIsPatient) {
        uploaderInfo = "You (Patient)";
      } else if (uploaderIsLabTech) {
        uploaderInfo = `Lab Technician (${metadata.uploadedBy.substring(0, 6)}...${metadata.uploadedBy.substring(38)})`;
      } else if (metadata.uploadedBy) {
        uploaderInfo = `${metadata.uploadedBy.substring(0, 6)}...${metadata.uploadedBy.substring(38)}`;
      }

      // Create a new window with the record information
      const recordWindow = window.open('', '_blank');
      recordWindow.document.write(`
        <html>
          <head>
            <title>Medical Record - ${ipfsHash}</title>
            <style>
              body { font-family: Arial, sans-serif; padding: 20px; max-width: 800px; margin: 0 auto; }
              h1 { color: #1976d2; }
              .info { background: #f5f5f5; padding: 15px; border-radius: 5px; margin-bottom: 20px; }
              .label { font-weight: bold; }
              .uploader-patient { color: #2e7d32; font-weight: bold; }
              .uploader-lab { color: #d32f2f; font-weight: bold; }
            </style>
          </head>
          <body>
            <h1>Medical Record Details</h1>
            <div class="info">
              <p><span class="label">Description:</span> ${metadata.description || 'No description'}</p>
              <p>
                <span class="label">Uploaded by:</span> 
                <span class="${uploaderIsPatient ? 'uploader-patient' : uploaderIsLabTech ? 'uploader-lab' : ''}">
                  ${uploaderInfo}
                </span>
              </p>
              <p><span class="label">Date:</span> ${new Date(Number(metadata.timestamp) || Date.now()).toLocaleString()}</p>
              <p><span class="label">IPFS Hash:</span> ${ipfsHash}</p>
              ${metadata.fileName ? `<p><span class="label">File name:</span> ${metadata.fileName}</p>` : ''}
            </div>
            <h2>Record Content</h2>
            ${recordUrl ? 
              (metadata.fileType?.includes('image') ? 
                `<img src="${recordUrl}" style="max-width: 100%;" alt="Medical record image" />` : 
                metadata.fileType?.includes('pdf') ?
                `<iframe src="${recordUrl}" width="100%" height="600px" style="border: none;"></iframe>` :
                `<a href="${recordUrl}" target="_blank" download="${metadata.fileName || 'record'}">Download File</a>`
              ) : 
              '<p>Could not load file content. The file may have been removed from IPFS.</p>'
            }
          </body>
        </html>
      `);
      recordWindow.document.close();
      
    } catch (err) {
      console.error("View record error:", err);
      setError(`Failed to view record: ${err.message}`);
    } finally {
      setLoading(prev => ({ ...prev, viewingRecord: false }));
    }
  };

  // Retry loading data
  const retryLoadData = async () => {
    setError(null);
    await loadPatientData(account, contracts);
  };

  if (loading.page) {
    return (
      <Container maxWidth="md" sx={{ textAlign: 'center', mt: 4 }}>
        <CircularProgress />
        <Typography variant="h6" sx={{ mt: 2 }}>
          Loading patient dashboard...
        </Typography>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ my: 4 }}>
      <Typography variant="h3" component="h1" gutterBottom>
        Patient Dashboard
      </Typography>
      
      {error && (
        <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 3 }}>
          <Typography variant="body1">{error}</Typography>
          <Button 
            size="small" 
            onClick={retryLoadData}
            sx={{ mt: 1 }}
          >
            Retry Loading Data
          </Button>
        </Alert>
      )}
      
      {success && (
        <Alert severity="success" onClose={() => setSuccess(null)} sx={{ mb: 3 }}>
          {success}
        </Alert>
      )}

      {!patientData.isRegistered ? (
        <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
          <Typography variant="h5" gutterBottom>
            Patient Registration
          </Typography>
          <Grid container spacing={3}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Full Name*"
                value={patientForm.name}
                onChange={(e) => setPatientForm({ ...patientForm, name: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Date of Birth*"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={patientForm.dob}
                onChange={(e) => setPatientForm({ ...patientForm, dob: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Gender"
                value={patientForm.gender}
                onChange={(e) => setPatientForm({ ...patientForm, gender: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Physical Address"
                value={patientForm.physicalAddress}
                onChange={(e) => setPatientForm({ ...patientForm, physicalAddress: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Unique ID*"
                value={patientForm.uniqueId}
                onChange={(e) => setPatientForm({ ...patientForm, uniqueId: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <Button
                variant="contained"
                color="primary"
                onClick={registerPatient}
                disabled={!patientForm.name || !patientForm.dob || !patientForm.uniqueId || loading.register}
              >
                {loading.register ? <CircularProgress size={24} /> : "Register as Patient"}
              </Button>
            </Grid>
          </Grid>
        </Paper>
      ) : (
        <>
          <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
            <Typography variant="h5" gutterBottom>
              Welcome, {patientData.name}
            </Typography>
            <Typography variant="body1" gutterBottom>
              <strong>Patient ID:</strong> {patientData.uniqueId}
            </Typography>
            <Typography variant="body1" gutterBottom>
              <strong>Date of Birth:</strong> {new Date(Number(patientData.dob) * 1000).toLocaleDateString()}
            </Typography>
            <Typography variant="body1" gutterBottom>
              <strong>Gender:</strong> {patientData.gender}
            </Typography>
            <Typography variant="body1">
              <strong>Address:</strong> {patientData.physicalAddress}
            </Typography>
          </Paper>

          {/* Medical Records Section */}
          <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h5" gutterBottom>
                <MedicalServicesIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
                Medical Records
              </Typography>
              <Button
                variant="outlined"
                onClick={fetchMedicalRecords}
                disabled={loading.fetchingRecords}
                startIcon={loading.fetchingRecords ? <CircularProgress size={20} /> : <RefreshIcon />}
              >
                {loading.fetchingRecords ? "Fetching..." : "Refresh Records"}
              </Button>
            </Box>
            
            <Grid container spacing={3} sx={{ mb: 3 }}>
              <Grid item xs={12} md={8}>
                <TextField
                  fullWidth
                  label="Record Description"
                  value={medicalRecord.description}
                  onChange={(e) => setMedicalRecord({ ...medicalRecord, description: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} md={4}>
                <Button
                  fullWidth
                  variant="outlined"
                  component="label"
                  startIcon={<CloudUploadIcon />}
                >
                  Upload Medical Record
                  <input
                    type="file"
                    hidden
                    onChange={(e) => setMedicalRecord({ ...medicalRecord, file: e.target.files[0] })}
                  />
                </Button>
                {medicalRecord.file && (
                  <Typography variant="caption" display="block" sx={{ mt: 1 }}>
                    Selected: {medicalRecord.file.name}
                  </Typography>
                )}
              </Grid>
              <Grid item xs={12}>
                <Button
                  variant="contained"
                  color="primary"
                  onClick={uploadMedicalRecord}
                  disabled={!medicalRecord.file || loading.upload}
                  startIcon={loading.upload ? <CircularProgress size={24} /> : <CloudUploadIcon />}
                >
                  {loading.upload ? "Uploading..." : "Upload to Blockchain"}
                </Button>
              </Grid>
            </Grid>

            <Divider sx={{ my: 3 }} />

            <Typography variant="h6" gutterBottom>
              Your Medical Records
            </Typography>
            
            {patientData.records.length > 0 ? (
              <List>
                {patientData.records.map((record, index) => (
                  <ListItem key={index}>
                    <ListItemText
                      primary={`Record ${index + 1}`}
                      secondary={
                        <>
                          <Typography variant="body2">
                            IPFS Hash: {record}
                          </Typography>
                          <Button 
                            variant="outlined" 
                            size="small"
                            onClick={() => viewMedicalRecord(record)}
                            sx={{ mt: 1 }}
                            disabled={loading.viewingRecord}
                          >
                            {loading.viewingRecord ? "Loading..." : "View Record Details"}
                          </Button>
                        </>
                      }
                    />
                  </ListItem>
                ))}
              </List>
            ) : (
              <Typography variant="body1" color="textSecondary">
                No medical records found.
              </Typography>
            )}
          </Paper>

          {/* Access Management Section */}
          <Paper elevation={3} sx={{ p: 3 }}>
            <Typography variant="h5" gutterBottom>
              <ContactPageIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
              Manage Access
            </Typography>
            
            <Grid container spacing={3} sx={{ mb: 3 }}>
              {/* Doctor Access */}
              <Grid item xs={12} md={4}>
                <Typography variant="h6" gutterBottom>
                  <LocalHospitalIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
                  Doctor Access
                </Typography>
                <TextField
                  fullWidth
                  label="Doctor Ethereum Address"
                  value={accessForm.doctorAddress}
                  onChange={(e) => setAccessForm({ ...accessForm, doctorAddress: e.target.value })}
                  sx={{ mb: 2 }}
                />
                <Button
                  variant="contained"
                  color="primary"
                  onClick={grantDoctorAccess}
                  disabled={!accessForm.doctorAddress || loading.grantAccess}
                  startIcon={loading.grantAccess ? <CircularProgress size={24} /> : <PersonAddIcon />}
                >
                  {loading.grantAccess ? "Processing..." : "Grant Access"}
                </Button>
                
                <Typography variant="subtitle2" sx={{ mt: 2 }}>
                  Authorized Doctors ({patientData.doctors.length})
                </Typography>
                {patientData.doctors.length > 0 ? (
                  <Box sx={{ maxHeight: 200, overflow: 'auto', mt: 1 }}>
                    {patientData.doctors.map((doctor, index) => (
                      <Chip 
                        key={index}
                        label={`${doctor.substring(0, 6)}...${doctor.substring(38)}`}
                        sx={{ m: 0.5 }}
                        size="small"
                      />
                    ))}
                  </Box>
                ) : (
                  <Typography variant="body2" color="textSecondary">
                    No doctors authorized.
                  </Typography>
                )}
              </Grid>

              {/* Lab Technician Access */}
              <Grid item xs={12} md={4}>
                <Typography variant="h6" gutterBottom>
                  <ScienceIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
                  Lab Technician Access
                </Typography>
                <TextField
                  fullWidth
                  label="Lab Technician Address"
                  value={accessForm.labTechAddress}
                  onChange={(e) => setAccessForm({ ...accessForm, labTechAddress: e.target.value })}
                  sx={{ mb: 2 }}
                />
                <Button
                  variant="contained"
                  color="primary"
                  onClick={grantLabTechAccess}
                  disabled={!accessForm.labTechAddress || loading.grantingLabAccess}
                  startIcon={loading.grantingLabAccess ? <CircularProgress size={24} /> : <PersonAddIcon />}
                >
                  {loading.grantingLabAccess ? "Processing..." : "Grant Access"}
                </Button>
                
                <Typography variant="subtitle2" sx={{ mt: 2 }}>
                  Authorized Lab Technicians ({patientData.labTechnicians.length})
                </Typography>
                {patientData.labTechnicians.length > 0 ? (
                  <Box sx={{ maxHeight: 200, overflow: 'auto', mt: 1 }}>
                    {patientData.labTechnicians.map((tech, index) => (
                      <Chip 
                        key={index}
                        label={`${tech.substring(0, 6)}...${tech.substring(38)}`}
                        sx={{ m: 0.5 }}
                        size="small"
                      />
                    ))}
                  </Box>
                ) : (
                  <Typography variant="body2" color="textSecondary">
                    No lab technicians authorized.
                  </Typography>
                )}
              </Grid>

              {/* Insurance Provider Access */}
              <Grid item xs={12} md={4}>
                <Typography variant="h6" gutterBottom>
                  <MonetizationOnIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
                  Insurance Provider Access
                </Typography>
                <TextField
                  fullWidth
                  label="Insurance Provider Address"
                  value={accessForm.insuranceAddress}
                  onChange={(e) => setAccessForm({ ...accessForm, insuranceAddress: e.target.value })}
                  sx={{ mb: 2 }}
                />
                <Button
                  variant="contained"
                  color="primary"
                  onClick={grantInsuranceAccess}
                  disabled={!accessForm.insuranceAddress || loading.grantingInsuranceAccess}
                  startIcon={loading.grantingInsuranceAccess ? <CircularProgress size={24} /> : <PersonAddIcon />}
                >
                  {loading.grantingInsuranceAccess ? "Processing..." : "Grant Access"}
                </Button>
                
                <Typography variant="subtitle2" sx={{ mt: 2 }}>
                  Authorized Insurance Providers ({patientData.insuranceProviders.length})
                </Typography>
                {patientData.insuranceProviders.length > 0 ? (
                  <Box sx={{ maxHeight: 200, overflow: 'auto', mt: 1 }}>
                    {patientData.insuranceProviders.map((provider, index) => (
                      <Chip 
                        key={index}
                        label={`${provider.substring(0, 6)}...${provider.substring(38)}`}
                        sx={{ m: 0.5 }}
                        size="small"
                      />
                    ))}
                  </Box>
                ) : (
                  <Typography variant="body2" color="textSecondary">
                    No insurance providers authorized.
                  </Typography>
                )}
              </Grid>
            </Grid>
          </Paper>
        </>
      )}
    </Container>
  );
};

export default PatientDashboard;