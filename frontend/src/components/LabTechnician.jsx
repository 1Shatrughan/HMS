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
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  MenuItem,
  InputAdornment,
  FormControl,
  InputLabel,
  Select,
  FormHelperText,
  Avatar
} from "@mui/material";
import ScienceIcon from '@mui/icons-material/Science';
import UploadIcon from '@mui/icons-material/Upload';
import SearchIcon from '@mui/icons-material/Search';
import DescriptionIcon from '@mui/icons-material/Description';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import BadgeIcon from '@mui/icons-material/Badge';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import TransgenderIcon from '@mui/icons-material/Transgender';
import PhoneIcon from '@mui/icons-material/Phone';
import WorkIcon from '@mui/icons-material/Work';

const LabTechnicianDashboard = () => {
  const [web3, setWeb3] = useState(null);
  const [account, setAccount] = useState("");
  const [contracts, setContracts] = useState(null);
  const [loading, setLoading] = useState({
    page: true,
    register: false,
    search: false,
    upload: false,
    viewResult: false
  });
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Lab technician data
  const [labTechData, setLabTechData] = useState({
    isRegistered: false,
    name: "",
    dob: "",
    gender: "",
    labAddress: "",
    uniqueId: "",
    specialization: "",
    yearsOfExperience: "",
    licenseNumber: "",
    contactNumber: "",
    email: ""
  });

  // Form validation
  const [validationErrors, setValidationErrors] = useState({
    name: false,
    dob: false,
    gender: false,
    labAddress: false,
    uniqueId: false,
    specialization: false,
    yearsOfExperience: false,
    licenseNumber: false,
    contactNumber: false,
    email: false
  });

  // Patient search
  const [patientSearch, setPatientSearch] = useState({
    address: "",
    patientInfo: null,
    pendingTests: [],
    completedTests: []
  });

  // Test result upload
  const [testResultForm, setTestResultForm] = useState({
    testName: "",
    file: null,
    notes: "",
    ipfsHash: ""
  });

  // Dialog state
  const [openDialog, setOpenDialog] = useState(false);
  const [dialogContent, setDialogContent] = useState("");

  // Safe contract getter with validation
  const getContractSafe = (contractName) => {
    if (!contracts || !contracts[contractName]) {
      throw new Error(`${contractName} contract not initialized`);
    }
    return contracts[contractName];
  };

  // Initialize Web3 and contracts
  useEffect(() => {
    const initialize = async () => {
      try {
        const { web3: web3Instance, contracts: contractInstances } = await initWeb3();
        setWeb3(web3Instance);
        setContracts(contractInstances);

        const currentAccount = await getCurrentAccount();
        setAccount(currentAccount);

        // Check if lab technician is registered
        const labContract = getContractSafe('labContract');
        const labTech = await labContract.methods.labTechnicians(currentAccount).call();
        
        if (labTech.isRegistered) {
          setLabTechData({
            isRegistered: true,
            name: labTech.name,
            labAddress: labTech.labAddress,
            specialization: labTech.specialization,
            uniqueId: labTech.uniqueId.toString()
          });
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
          // Reload lab tech data when account changes
          initialize();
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

  // Validate form fields
  const validateForm = () => {
    const errors = {
      name: !labTechData.name,
      dob: !labTechData.dob,
      gender: !labTechData.gender,
      labAddress: !labTechData.labAddress,
      uniqueId: !labTechData.uniqueId,
      specialization: !labTechData.specialization,
      yearsOfExperience: !labTechData.yearsOfExperience,
      licenseNumber: !labTechData.licenseNumber,
      contactNumber: !labTechData.contactNumber,
      email: !labTechData.email
    };

    setValidationErrors(errors);
    return !Object.values(errors).some(error => error);
  };

  // Register lab technician
  const registerLabTech = async () => {
    if (!validateForm()) {
      setError("Please fill all required fields correctly");
      return;
    }

    try {
      setLoading(prev => ({ ...prev, register: true }));
      const labContract = getContractSafe('labContract');
      
      // Convert date to timestamp
      const dobTimestamp = Math.floor(new Date(labTechData.dob).getTime() / 1000);
      
      await labContract.methods.registerLabTechnician(
        labTechData.name,
        dobTimestamp,
        labTechData.gender,
        labTechData.labAddress,
        labTechData.uniqueId,
        labTechData.specialization,
        parseInt(labTechData.yearsOfExperience),
        labTechData.licenseNumber,
        labTechData.contactNumber,
        labTechData.email
      ).send({ from: account });

      setLabTechData(prev => ({
        ...prev,
        isRegistered: true
      }));
      setSuccess("Lab technician registered successfully!");
      setLoading(prev => ({ ...prev, register: false }));
    } catch (err) {
      console.error("Registration error:", err);
      setError(`Registration failed: ${err.reason || err.message}`);
      setLoading(prev => ({ ...prev, register: false }));
    }
  };

  // Search for patient tests
  const searchPatientTests = async () => {
    try {
      if (!patientSearch.address) {
        throw new Error("Please enter patient address");
      }

      if (!web3.utils.isAddress(patientSearch.address)) {
        throw new Error("Invalid Ethereum address");
      }

      setLoading(prev => ({ ...prev, search: true }));
      const accessControlContract = getContractSafe('accessControlContract');
      const labContract = getContractSafe('labContract');
      const patientContract = getContractSafe('patientContract');
      
      // Check if patient exists
      const patient = await patientContract.methods
        .patients(patientSearch.address)
        .call();
        
      if (!patient.isRegistered) {
        throw new Error("Patient not registered in the system");
      }

      // Check if lab tech has access
      const hasAccess = await accessControlContract.methods
        .hasLabTechAccess(patientSearch.address, account)
        .call();

      if (!hasAccess) {
        throw new Error("You don't have access to this patient's records. The patient must grant you access first.");
      }

      // Get patient basic info
      const patientInfo = await patientContract.methods
        .getPatientInfo(patientSearch.address)
        .call({ from: account });

      // Get pending tests from doctor suggestions
      const doctorContract = getContractSafe('doctorContract');
      let pendingTests = [];
      try {
        const doctorSuggestions = await doctorContract.methods
          .getPatientRecords(patientSearch.address)
          .call({ from: account });
        
        pendingTests = doctorSuggestions
          .filter(suggestion => suggestion.testName && !suggestion.resultHash)
          .map(suggestion => ({
            testName: suggestion.testName,
            notes: suggestion.notes,
            timestamp: Number(suggestion.timestamp),
            requestedBy: suggestion.createdBy
          }));
      } catch (err) {
        console.warn("Could not load pending tests:", err.message);
      }

      // Get completed tests
      let completedTests = [];
      try {
        completedTests = await labContract.methods
          .getPatientTestResults(patientSearch.address)
          .call({ from: account });
      } catch (err) {
        console.warn("Could not load completed tests:", err.message);
      }

      setPatientSearch({
        ...patientSearch,
        patientInfo: {
          name: patientInfo.name,
          gender: patientInfo.gender,
          physicalAddress: patientInfo.physicalAddress
        },
        pendingTests,
        completedTests: completedTests.map(test => ({
          testName: test.testName,
          resultHash: test.resultHash,
          notes: test.notes,
          timestamp: Number(test.timestamp),
          uploadedBy: test.uploadedBy
        }))
      });
      setSuccess("Patient tests loaded successfully!");
      setLoading(prev => ({ ...prev, search: false }));
    } catch (err) {
      console.error("Search patient error:", err);
      setError(`Failed to search patient: ${err.message}`);
      setLoading(prev => ({ ...prev, search: false }));
    }
  };

  // Upload test result
  const uploadTestResult = async () => {
    try {
      if (!patientSearch.address || !testResultForm.testName || !testResultForm.file) {
        throw new Error("Patient address, test name and file are required");
      }

      setLoading(prev => ({ ...prev, upload: true }));
      const labContract = getContractSafe('labContract');
      
      // Create metadata
      const metadata = {
        patientId: patientSearch.address,
        testName: testResultForm.testName,
        notes: testResultForm.notes,
        uploadedBy: account,
        timestamp: Date.now().toString(),
        fileType: testResultForm.file.type,
        fileName: testResultForm.file.name
      };

      // Upload file and metadata to IPFS
      const { ipfsHash: fileHash } = await uploadMedicalRecordToIPFS(testResultForm.file);
      const { ipfsHash: metadataHash } = await uploadMedicalRecordToIPFS(
        new Blob([JSON.stringify(metadata)], { type: 'application/json' })
      );

      // Submit to blockchain using metadata hash
      await labContract.methods.uploadTestResult(
        patientSearch.address,
        testResultForm.testName,
        metadataHash,
        testResultForm.notes || ""
      ).send({ from: account });

      // Refresh completed tests
      const completedTests = await labContract.methods
        .getPatientTestResults(patientSearch.address)
        .call({ from: account });

      setPatientSearch(prev => ({
        ...prev,
        completedTests: completedTests.map(test => ({
          testName: test.testName,
          resultHash: test.resultHash,
          notes: test.notes,
          timestamp: Number(test.timestamp),
          uploadedBy: test.uploadedBy
        }))
      }));
      setSuccess("Test result uploaded successfully!");
      setTestResultForm({ testName: "", file: null, notes: "", ipfsHash: "" });
      setLoading(prev => ({ ...prev, upload: false }));
    } catch (err) {
      console.error("Upload test result error:", err);
      setError(`Failed to upload test result: ${err.reason || err.message}`);
      setLoading(prev => ({ ...prev, upload: false }));
    }
  };

  // View test result details
  const viewTestResult = async (ipfsHash) => {
    try {
      setLoading(prev => ({ ...prev, viewResult: true }));
      const result = await fetchFromIPFS(ipfsHash);
      
      // Parse the metadata
      let metadata;
      let fileUrl = null;
      
      if (result instanceof Blob) {
        // If it's a file blob
        fileUrl = URL.createObjectURL(result);
        metadata = {
          fileName: "Test Result File",
          fileType: result.type,
          uploadedBy: "Unknown",
          timestamp: Date.now()
        };
      } else {
        // If it's metadata JSON
        metadata = result;
        try {
          // Try to fetch the actual file if referenced
          if (metadata.fileHash) {
            const fileBlob = await fetchFromIPFS(metadata.fileHash);
            fileUrl = URL.createObjectURL(fileBlob);
          }
        } catch (fileErr) {
          console.warn("Could not fetch test result file:", fileErr);
        }
      }

      // Create a display window
      const resultWindow = window.open('', '_blank');
      resultWindow.document.write(`
        <html>
          <head>
            <title>Test Result - ${metadata.testName || 'Unknown Test'}</title>
            <style>
              body { font-family: Arial, sans-serif; padding: 20px; max-width: 800px; margin: 0 auto; }
              h1 { color: #1976d2; }
              .info { background: #f5f5f5; padding: 15px; border-radius: 5px; margin-bottom: 20px; }
              .label { font-weight: bold; }
            </style>
          </head>
          <body>
            <h1>Test Result Details</h1>
            <div class="info">
              <p><span class="label">Test Name:</span> ${metadata.testName || 'N/A'}</p>
              <p><span class="label">Uploaded by:</span> ${metadata.uploadedBy || 'Unknown'}</p>
              <p><span class="label">Date:</span> ${new Date(Number(metadata.timestamp) || Date.now()).toLocaleString()}</p>
              <p><span class="label">Notes:</span> ${metadata.notes || 'No notes provided'}</p>
              <p><span class="label">IPFS Hash:</span> ${ipfsHash}</p>
              ${metadata.fileName ? `<p><span class="label">File name:</span> ${metadata.fileName}</p>` : ''}
            </div>
            <h2>Test Result Content</h2>
            ${fileUrl ? 
              (metadata.fileType?.includes('image') ? 
                `<img src="${fileUrl}" style="max-width: 100%;" alt="Test result" />` : 
                metadata.fileType?.includes('pdf') ?
                `<iframe src="${fileUrl}" width="100%" height="600px" style="border: none;"></iframe>` :
                `<a href="${fileUrl}" target="_blank" download="${metadata.fileName || 'test_result'}">Download Test Result</a>`
              ) : 
              '<p>Test result file not available or could not be loaded.</p>'
            }
          </body>
        </html>
      `);
      resultWindow.document.close();
      
      setLoading(prev => ({ ...prev, viewResult: false }));
    } catch (err) {
      console.error("View test result error:", err);
      setError(`Failed to view test result: ${err.message}`);
      setLoading(prev => ({ ...prev, viewResult: false }));
    }
  };

  // Clear patient search
  const clearSearch = () => {
    setPatientSearch({
      address: "",
      patientInfo: null,
      pendingTests: [],
      completedTests: []
    });
  };

  if (loading.page) {
    return (
      <Container maxWidth="md" style={{ textAlign: 'center', marginTop: '2rem' }}>
        <CircularProgress />
        <Typography variant="h6" style={{ marginTop: '1rem' }}>
          Loading lab technician dashboard...
        </Typography>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg">
      <Box my={4}>
        <Typography variant="h3" component="h1" gutterBottom>
          Lab Technician Dashboard
        </Typography>
        
        {error && (
          <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 3 }}>
            <Typography variant="body1">{error}</Typography>
          </Alert>
        )}
        
        {success && (
          <Alert severity="success" onClose={() => setSuccess(null)} sx={{ mb: 3 }}>
            {success}
          </Alert>
        )}

        {!labTechData.isRegistered ? (
          <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
            <Box display="flex" alignItems="center" mb={3}>
              <Avatar sx={{ bgcolor: 'primary.main', mr: 2 }}>
                <ScienceIcon />
              </Avatar>
              <Typography variant="h5">
                Lab Technician Registration
              </Typography>
            </Box>
            <Typography variant="body1" color="textSecondary" gutterBottom>
              Complete your registration to access lab technician features. All fields are required.
            </Typography>
            
            <Grid container spacing={3} sx={{ mt: 2 }}>
              {/* Personal Information */}
              <Grid item xs={12}>
                <Typography variant="h6" gutterBottom sx={{ borderBottom: '1px solid #eee', pb: 1 }}>
                  Personal Information
                </Typography>
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Full Name *"
                  value={labTechData.name}
                  onChange={(e) => setLabTechData({ ...labTechData, name: e.target.value })}
                  error={validationErrors.name}
                  helperText={validationErrors.name ? "Name is required" : ""}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <BadgeIcon color="action" />
                      </InputAdornment>
                    ),
                  }}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Date of Birth *"
                  type="date"
                  InputLabelProps={{ shrink: true }}
                  value={labTechData.dob}
                  onChange={(e) => setLabTechData({ ...labTechData, dob: e.target.value })}
                  error={validationErrors.dob}
                  helperText={validationErrors.dob ? "Date of birth is required" : ""}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <CalendarTodayIcon color="action" />
                      </InputAdornment>
                    ),
                  }}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth error={validationErrors.gender}>
                  <InputLabel>Gender *</InputLabel>
                  <Select
                    value={labTechData.gender}
                    label="Gender *"
                    onChange={(e) => setLabTechData({ ...labTechData, gender: e.target.value })}
                    startAdornment={
                      <InputAdornment position="start">
                        <TransgenderIcon color="action" />
                      </InputAdornment>
                    }
                  >
                    <MenuItem value="Male">Male</MenuItem>
                    <MenuItem value="Female">Female</MenuItem>
                    <MenuItem value="Other">Other</MenuItem>
                    <MenuItem value="Prefer not to say">Prefer not to say</MenuItem>
                  </Select>
                  {validationErrors.gender && (
                    <FormHelperText>Gender is required</FormHelperText>
                  )}
                </FormControl>
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Contact Number *"
                  value={labTechData.contactNumber}
                  onChange={(e) => setLabTechData({ ...labTechData, contactNumber: e.target.value })}
                  error={validationErrors.contactNumber}
                  helperText={validationErrors.contactNumber ? "Valid contact number is required" : ""}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <PhoneIcon color="action" />
                      </InputAdornment>
                    ),
                  }}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Email *"
                  type="email"
                  value={labTechData.email}
                  onChange={(e) => setLabTechData({ ...labTechData, email: e.target.value })}
                  error={validationErrors.email}
                  helperText={validationErrors.email ? "Valid email is required" : ""}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Unique ID *"
                  value={labTechData.uniqueId}
                  onChange={(e) => setLabTechData({ ...labTechData, uniqueId: e.target.value })}
                  error={validationErrors.uniqueId}
                  helperText={validationErrors.uniqueId ? "Unique ID is required" : ""}
                />
              </Grid>
              
              {/* Professional Information */}
              <Grid item xs={12}>
                <Typography variant="h6" gutterBottom sx={{ borderBottom: '1px solid #eee', pb: 1, mt: 2 }}>
                  Professional Information
                </Typography>
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Specialization *"
                  value={labTechData.specialization}
                  onChange={(e) => setLabTechData({ ...labTechData, specialization: e.target.value })}
                  error={validationErrors.specialization}
                  helperText={validationErrors.specialization ? "Specialization is required" : ""}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LocalHospitalIcon color="action" />
                      </InputAdornment>
                    ),
                  }}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Years of Experience *"
                  type="number"
                  value={labTechData.yearsOfExperience}
                  onChange={(e) => setLabTechData({ ...labTechData, yearsOfExperience: e.target.value })}
                  error={validationErrors.yearsOfExperience}
                  helperText={validationErrors.yearsOfExperience ? "Years of experience is required" : ""}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <WorkIcon color="action" />
                      </InputAdornment>
                    ),
                  }}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="License Number *"
                  value={labTechData.licenseNumber}
                  onChange={(e) => setLabTechData({ ...labTechData, licenseNumber: e.target.value })}
                  error={validationErrors.licenseNumber}
                  helperText={validationErrors.licenseNumber ? "License number is required" : ""}
                />
              </Grid>
              
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Lab Address *"
                  value={labTechData.labAddress}
                  onChange={(e) => setLabTechData({ ...labTechData, labAddress: e.target.value })}
                  error={validationErrors.labAddress}
                  helperText={validationErrors.labAddress ? "Lab address is required" : ""}
                  multiline
                  rows={3}
                />
              </Grid>
              
              <Grid item xs={12}>
                <Box display="flex" justifyContent="flex-end" mt={3}>
                  <Button
                    variant="contained"
                    color="primary"
                    onClick={registerLabTech}
                    disabled={loading.register}
                    size="large"
                    startIcon={loading.register ? <CircularProgress size={20} color="inherit" /> : null}
                  >
                    {loading.register ? "Registering..." : "Complete Registration"}
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </Paper>
        ) : (
          <>
            <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
              <Box display="flex" alignItems="center" mb={2}>
                <Avatar sx={{ bgcolor: 'primary.main', mr: 2 }}>
                  <ScienceIcon />
                </Avatar>
                <Typography variant="h5">
                  Welcome, {labTechData.name}
                </Typography>
              </Box>
              <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                  <Typography variant="body1" gutterBottom>
                    <strong>Lab Address:</strong> {labTechData.labAddress}
                  </Typography>
                  <Typography variant="body1" gutterBottom>
                    <strong>Specialization:</strong> {labTechData.specialization}
                  </Typography>
                </Grid>
                <Grid item xs={12} md={6}>
                  <Typography variant="body1" gutterBottom>
                    <strong>License Number:</strong> {labTechData.licenseNumber}
                  </Typography>
                  <Typography variant="body1">
                    <strong>Lab Tech ID:</strong> {labTechData.uniqueId}
                  </Typography>
                </Grid>
              </Grid>
            </Paper>

            {/* Patient Test Search Section */}
            <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                <Box display="flex" alignItems="center">
                  <SearchIcon color="primary" sx={{ mr: 1 }} />
                  <Typography variant="h5">
                    Patient Tests
                  </Typography>
                </Box>
                {patientSearch.patientInfo && (
                  <Button variant="outlined" onClick={clearSearch}>
                    Clear Search
                  </Button>
                )}
              </Box>
              
              <Grid container spacing={3} sx={{ mb: 3 }}>
                <Grid item xs={12} md={8}>
                  <TextField
                    fullWidth
                    label="Patient Ethereum Address"
                    value={patientSearch.address}
                    onChange={(e) => setPatientSearch({ ...patientSearch, address: e.target.value })}
                    placeholder="0x..."
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <Button
                    fullWidth
                    variant="contained"
                    color="primary"
                    onClick={searchPatientTests}
                    disabled={!patientSearch.address || loading.search}
                    startIcon={loading.search ? <CircularProgress size={20} /> : <SearchIcon />}
                  >
                    {loading.search ? "Searching..." : "Search Tests"}
                  </Button>
                </Grid>
              </Grid>

              {patientSearch.patientInfo && (
                <>
                  <Divider sx={{ my: 3 }} />
                  
                  <Typography variant="h6" gutterBottom>
                    Patient Information
                  </Typography>
                  <Grid container spacing={2} sx={{ mb: 3 }}>
                    <Grid item xs={12} md={4}>
                      <Typography variant="body1">
                        <strong>Name:</strong> {patientSearch.patientInfo.name}
                      </Typography>
                    </Grid>
                    <Grid item xs={12} md={4}>
                      <Typography variant="body1">
                        <strong>Gender:</strong> {patientSearch.patientInfo.gender}
                      </Typography>
                    </Grid>
                    <Grid item xs={12} md={4}>
                      <Typography variant="body1">
                        <strong>Address:</strong> {patientSearch.patientInfo.physicalAddress}
                      </Typography>
                    </Grid>
                  </Grid>

                  {patientSearch.pendingTests.length > 0 && (
                    <>
                      <Typography variant="h6" gutterBottom>
                        Pending Tests ({patientSearch.pendingTests.length})
                      </Typography>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Test Name</TableCell>
                            <TableCell>Requested</TableCell>
                            <TableCell>Notes</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {patientSearch.pendingTests.map((test, index) => (
                            <TableRow key={index}>
                              <TableCell>{test.testName}</TableCell>
                              <TableCell>
                                {new Date(test.timestamp * 1000).toLocaleString()}
                              </TableCell>
                              <TableCell>{test.notes || "N/A"}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </>
                  )}
                </>
              )}
            </Paper>

            {patientSearch.patientInfo && (
              /* Test Result Upload Section */
              <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
                <Box display="flex" alignItems="center" mb={3}>
                  <UploadIcon color="primary" sx={{ mr: 1 }} />
                  <Typography variant="h5">
                    Upload Test Results
                  </Typography>
                </Box>
                
                <Grid container spacing={3}>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      label="Test Name*"
                      value={testResultForm.testName}
                      onChange={(e) => setTestResultForm({ ...testResultForm, testName: e.target.value })}
                      sx={{ mb: 2 }}
                    />
                    <TextField
                      fullWidth
                      label="Notes"
                      multiline
                      rows={3}
                      value={testResultForm.notes}
                      onChange={(e) => setTestResultForm({ ...testResultForm, notes: e.target.value })}
                      sx={{ mb: 2 }}
                    />
                    <Button
                      fullWidth
                      variant="outlined"
                      component="label"
                      startIcon={<DescriptionIcon />}
                      sx={{ mb: 2 }}
                    >
                      Select Result File
                      <input
                        type="file"
                        hidden
                        onChange={(e) => setTestResultForm({ ...testResultForm, file: e.target.files[0] })}
                      />
                    </Button>
                    {testResultForm.file && (
                      <Typography variant="body2" sx={{ mb: 2 }}>
                        Selected: {testResultForm.file.name}
                      </Typography>
                    )}
                    <Button
                      variant="contained"
                      color="primary"
                      onClick={uploadTestResult}
                      disabled={!testResultForm.testName || !testResultForm.file || loading.upload}
                      startIcon={loading.upload ? <CircularProgress size={20} /> : <UploadIcon />}
                      fullWidth
                    >
                      {loading.upload ? "Uploading..." : "Upload Result"}
                    </Button>
                  </Grid>

                  <Grid item xs={12} md={6}>
                    <Typography variant="h6" gutterBottom>
                      Completed Test Results ({patientSearch.completedTests.length})
                    </Typography>
                    {patientSearch.completedTests.length > 0 ? (
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Test Name</TableCell>
                            <TableCell>Date</TableCell>
                            <TableCell>Actions</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {patientSearch.completedTests.map((test, index) => (
                            <TableRow key={index}>
                              <TableCell>{test.testName}</TableCell>
                              <TableCell>
                                {new Date(test.timestamp * 1000).toLocaleDateString()}
                              </TableCell>
                              <TableCell>
                                <Button 
                                  size="small" 
                                  onClick={() => viewTestResult(test.resultHash)}
                                  disabled={loading.viewResult}
                                >
                                  {loading.viewResult ? "Loading..." : "View"}
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    ) : (
                      <Typography variant="body1" color="textSecondary">
                        No test results uploaded yet for this patient.
                      </Typography>
                    )}
                  </Grid>
                </Grid>
              </Paper>
            )}
          </>
        )}
      </Box>
    </Container>
  );
};

export default LabTechnicianDashboard;