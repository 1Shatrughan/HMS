import React, { useState, useEffect } from "react";
import Web3 from "web3";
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
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  MenuItem
} from "@mui/material";
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';
import ScienceIcon from '@mui/icons-material/Science';
import PersonSearchIcon from '@mui/icons-material/PersonSearch';
import NoteAddIcon from '@mui/icons-material/NoteAdd';
import DescriptionIcon from '@mui/icons-material/Description';

const DoctorDashboard = () => {
  const [web3, setWeb3] = useState(null);
  const [account, setAccount] = useState("");
  const [contracts, setContracts] = useState(null);
  const [loading, setLoading] = useState({
    page: true,
    register: false,
    search: false,
    suggestTest: false,
    providePrescription: false
  });
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Doctor data
  const [doctorData, setDoctorData] = useState({
    isRegistered: false,
    name: "",
    dob: "",
    gender: "",
    specialization: "",
    practiceAddress: "",
    uniqueId: ""
  });

  // Patient search
  const [patientSearch, setPatientSearch] = useState({
    address: "",
    patientInfo: null,
    records: [],
    suggestions: []
  });

  // Test suggestion form
  const [testForm, setTestForm] = useState({
    testName: "",
    notes: "",
    ipfsHash: ""
  });

  // Prescription form
  const [prescriptionForm, setPrescriptionForm] = useState({
    prescription: "",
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

        // Check if doctor is registered
        const doctorContract = getContractSafe('doctorContract');
        const doctor = await doctorContract.methods.doctors(currentAccount).call();
        
        if (doctor.isRegistered) {
          setDoctorData({
            isRegistered: true,
            name: doctor.name,
            specialization: doctor.specialization,
            practiceAddress: doctor.practiceAddress,
            uniqueId: doctor.uniqueId.toString()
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
          // Reload doctor data when account changes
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

  // Register doctor
  const registerDoctor = async () => {
    try {
      setLoading(prev => ({ ...prev, register: true }));
      const doctorContract = getContractSafe('doctorContract');
      
      // Convert date to timestamp
      const dobTimestamp = Math.floor(new Date(doctorData.dob).getTime() / 1000);
      
      await doctorContract.methods.registerDoctor(
        doctorData.name,
        dobTimestamp,
        doctorData.gender,
        doctorData.specialization,
        doctorData.practiceAddress,
        parseInt(doctorData.uniqueId)
      ).send({ from: account });

      setDoctorData(prev => ({
        ...prev,
        isRegistered: true
      }));
      setSuccess("Doctor registered successfully!");
      setLoading(prev => ({ ...prev, register: false }));
    } catch (err) {
      console.error("Registration error:", err);
      setError(`Registration failed: ${err.reason || err.message}`);
      setLoading(prev => ({ ...prev, register: false }));
    }
  };

  // Search patient and check access
  const searchPatient = async () => {
    try {
      if (!patientSearch.address) {
        throw new Error("Please enter patient address");
      }
  
      if (!web3.utils.isAddress(patientSearch.address)) {
        throw new Error("Invalid Ethereum address");
      }
  
      setLoading(prev => ({ ...prev, search: true }));
      const accessControlContract = getContractSafe('accessControlContract');
      const patientContract = getContractSafe('patientContract');
      const doctorContract = getContractSafe('doctorContract');
      
      // Check if patient exists
      const patient = await patientContract.methods
        .patients(patientSearch.address)
        .call();
        
      if (!patient.isRegistered) {
        throw new Error("Patient not registered in the system");
      }
  
      // Check if doctor has access using the new AccessControl contract
      const hasAccess = await accessControlContract.methods
        .hasDoctorAccess(patientSearch.address, account)
        .call();
  
      if (!hasAccess) {
        throw new Error("No access to patient records. The patient must grant you access first.");
      }
  
      // Get patient basic info
      const patientInfo = await patientContract.methods
        .getPatientInfo(patientSearch.address)
        .call({ from: account });

      // Get patient records
      const records = await patientContract.methods
        .getMedicalRecords(patientSearch.address)
        .call({ from: account });

      // Get doctor's suggestions and prescriptions for this patient
      const suggestions = await doctorContract.methods
        .getPatientRecords(patientSearch.address)
        .call({ from: account });

      setPatientSearch(prev => ({
        ...prev,
        patientInfo: {
          name: patientInfo.name,
          gender: patientInfo.gender,
          physicalAddress: patientInfo.physicalAddress
        },
        records: records.map(r => r.toString()),
        suggestions: suggestions.map(suggestion => ({
          testName: suggestion.testName,
          prescription: suggestion.prescription,
          notes: suggestion.notes,
          timestamp: Number(suggestion.timestamp),
          ipfsHash: suggestion.ipfsHash
        }))
      }));
      setSuccess("Patient records loaded successfully!");
      setLoading(prev => ({ ...prev, search: false }));
    } catch (err) {
      console.error("Search patient error:", err);
      setError(`Failed to search patient: ${err.message}`);
      setLoading(prev => ({ ...prev, search: false }));
    }
  };

  // Suggest test for patient
  const suggestTest = async () => {
    try {
      if (!patientSearch.address || !testForm.testName) {
        throw new Error("Patient address and test name are required");
      }

      setLoading(prev => ({ ...prev, suggestTest: true }));
      const doctorContract = getContractSafe('doctorContract');
      
      await doctorContract.methods.suggestTest(
        patientSearch.address,
        testForm.testName,
        testForm.notes,
        testForm.ipfsHash || "" // Optional IPFS hash for test documents
      ).send({ from: account });

      // Refresh suggestions
      const suggestions = await doctorContract.methods
        .getPatientRecords(patientSearch.address)
        .call({ from: account });

      setPatientSearch(prev => ({
        ...prev,
        suggestions: suggestions.map(suggestion => ({
          testName: suggestion.testName,
          prescription: suggestion.prescription,
          notes: suggestion.notes,
          timestamp: Number(suggestion.timestamp),
          ipfsHash: suggestion.ipfsHash
        }))
      }));
      setSuccess("Test suggested successfully!");
      setTestForm({ testName: "", notes: "", ipfsHash: "" });
      setLoading(prev => ({ ...prev, suggestTest: false }));
    } catch (err) {
      console.error("Suggest test error:", err);
      setError(`Failed to suggest test: ${err.reason || err.message}`);
      setLoading(prev => ({ ...prev, suggestTest: false }));
    }
  };

  // Provide prescription
  const providePrescription = async () => {
    try {
      if (!patientSearch.address || !prescriptionForm.prescription) {
        throw new Error("Patient address and prescription are required");
      }

      setLoading(prev => ({ ...prev, providePrescription: true }));
      const doctorContract = getContractSafe('doctorContract');
      
      await doctorContract.methods.providePrescription(
        patientSearch.address,
        prescriptionForm.prescription,
        prescriptionForm.notes,
        prescriptionForm.ipfsHash || "" // Optional IPFS hash for prescription documents
      ).send({ from: account });

      // Refresh suggestions
      const suggestions = await doctorContract.methods
        .getPatientRecords(patientSearch.address)
        .call({ from: account });

      setPatientSearch(prev => ({
        ...prev,
        suggestions: suggestions.map(suggestion => ({
          testName: suggestion.testName,
          prescription: suggestion.prescription,
          notes: suggestion.notes,
          timestamp: Number(suggestion.timestamp),
          ipfsHash: suggestion.ipfsHash
        }))
      }));
      setSuccess("Prescription provided successfully!");
      setPrescriptionForm({ prescription: "", notes: "", ipfsHash: "" });
      setLoading(prev => ({ ...prev, providePrescription: false }));
    } catch (err) {
      console.error("Provide prescription error:", err);
      setError(`Failed to provide prescription: ${err.reason || err.message}`);
      setLoading(prev => ({ ...prev, providePrescription: false }));
    }
  };

  // View record details
  const viewRecordDetails = (content) => {
    setDialogContent(content);
    setOpenDialog(true);
  };

  // Clear patient search
  const clearSearch = () => {
    setPatientSearch({
      address: "",
      patientInfo: null,
      records: [],
      suggestions: []
    });
  };

  if (loading.page) {
    return (
      <Container maxWidth="md" style={{ textAlign: 'center', marginTop: '2rem' }}>
        <CircularProgress />
        <Typography variant="h6" style={{ marginTop: '1rem' }}>
          Loading doctor dashboard...
        </Typography>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg">
      <Box my={4}>
        <Typography variant="h3" component="h1" gutterBottom>
          Doctor Dashboard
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

        {!doctorData.isRegistered ? (
          <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
            <Typography variant="h5" gutterBottom>
              Doctor Registration
            </Typography>
            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Full Name*"
                  value={doctorData.name}
                  onChange={(e) => setDoctorData({ ...doctorData, name: e.target.value })}
                  required
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Date of Birth*"
                  type="date"
                  InputLabelProps={{ shrink: true }}
                  onChange={(e) => setDoctorData({ ...doctorData, dob: e.target.value })}
                  required
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Gender*"
                  select
                  value={doctorData.gender}
                  onChange={(e) => setDoctorData({ ...doctorData, gender: e.target.value })}
                  required
                >
                  <MenuItem value="Male">Male</MenuItem>
                  <MenuItem value="Female">Female</MenuItem>
                  <MenuItem value="Other">Other</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Specialization*"
                  value={doctorData.specialization}
                  onChange={(e) => setDoctorData({ ...doctorData, specialization: e.target.value })}
                  required
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Practice Address*"
                  value={doctorData.practiceAddress}
                  onChange={(e) => setDoctorData({ ...doctorData, practiceAddress: e.target.value })}
                  required
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Unique ID*"
                  type="number"
                  value={doctorData.uniqueId}
                  onChange={(e) => setDoctorData({ ...doctorData, uniqueId: e.target.value })}
                  required
                  inputProps={{ min: 1 }}
                />
              </Grid>
              <Grid item xs={12}>
                <Button
                  variant="contained"
                  color="primary"
                  onClick={registerDoctor}
                  disabled={
                    !doctorData.name || 
                    !doctorData.dob || 
                    !doctorData.gender || 
                    !doctorData.specialization || 
                    !doctorData.practiceAddress || 
                    !doctorData.uniqueId ||
                    loading.register
                  }
                  startIcon={loading.register ? <CircularProgress size={20} /> : null}
                >
                  {loading.register ? "Registering..." : "Register as Doctor"}
                </Button>
              </Grid>
            </Grid>
          </Paper>
        ) : (
          <>
            <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
              <Typography variant="h5" gutterBottom>
                Welcome, Dr. {doctorData.name}
              </Typography>
              <Typography variant="body1" gutterBottom>
                <strong>Specialization:</strong> {doctorData.specialization}
              </Typography>
              <Typography variant="body1" gutterBottom>
                <strong>Practice Address:</strong> {doctorData.practiceAddress}
              </Typography>
              <Typography variant="body1">
                <strong>Doctor ID:</strong> {doctorData.uniqueId}
              </Typography>
            </Paper>

            {/* Patient Search Section */}
            <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <Typography variant="h5" gutterBottom>
                  <PersonSearchIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
                  Patient Records
                </Typography>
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
                    onClick={searchPatient}
                    disabled={!patientSearch.address || loading.search}
                    startIcon={loading.search ? <CircularProgress size={20} /> : <PersonSearchIcon />}
                  >
                    {loading.search ? "Searching..." : "Search Patient"}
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

                  <Typography variant="h6" gutterBottom>
                    <DescriptionIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
                    Medical Records ({patientSearch.records.length})
                  </Typography>
                  {patientSearch.records.length > 0 ? (
                    <List>
                      {patientSearch.records.map((record, index) => (
                        <ListItem key={index}>
                          <ListItemText
                            primary={`Medical Record #${index + 1}`}
                            secondary={
                              <Typography variant="body2">
                                IPFS Hash: {record}
                              </Typography>
                            }
                          />
                          <Button 
                            variant="outlined" 
                            onClick={() => viewRecordDetails(record)}
                          >
                            View Details
                          </Button>
                        </ListItem>
                      ))}
                    </List>
                  ) : (
                    <Typography variant="body1" color="textSecondary">
                      No medical records found for this patient.
                    </Typography>
                  )}
                </>
              )}
            </Paper>

            {patientSearch.patientInfo && (
              <>
                {/* Test Suggestions Section */}
                <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
                  <Typography variant="h5" gutterBottom>
                    <ScienceIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
                    Test Management
                  </Typography>
                  
                  <Grid container spacing={3}>
                    <Grid item xs={12} md={6}>
                      <Typography variant="h6" gutterBottom>
                        Suggest New Test
                      </Typography>
                      <TextField
                        fullWidth
                        label="Test Name*"
                        value={testForm.testName}
                        onChange={(e) => setTestForm({ ...testForm, testName: e.target.value })}
                        sx={{ mb: 2 }}
                      />
                      <TextField
                        fullWidth
                        label="Notes"
                        multiline
                        rows={3}
                        value={testForm.notes}
                        onChange={(e) => setTestForm({ ...testForm, notes: e.target.value })}
                        sx={{ mb: 2 }}
                      />
                      <TextField
                        fullWidth
                        label="IPFS Hash (Optional)"
                        value={testForm.ipfsHash}
                        onChange={(e) => setTestForm({ ...testForm, ipfsHash: e.target.value })}
                        sx={{ mb: 2 }}
                        placeholder="Qm..."
                      />
                      <Button
                        variant="contained"
                        color="primary"
                        onClick={suggestTest}
                        disabled={!testForm.testName || loading.suggestTest}
                        startIcon={loading.suggestTest ? <CircularProgress size={20} /> : <NoteAddIcon />}
                      >
                        {loading.suggestTest ? "Suggesting..." : "Suggest Test"}
                      </Button>
                    </Grid>

                    <Grid item xs={12} md={6}>
                      <Typography variant="h6" gutterBottom>
                        Previous Test Suggestions ({patientSearch.suggestions.filter(s => s.testName).length})
                      </Typography>
                      {patientSearch.suggestions.filter(s => s.testName).length > 0 ? (
                        <List dense>
                          {patientSearch.suggestions
                            .filter(s => s.testName)
                            .map((suggestion, index) => (
                              <ListItem key={index}>
                                <ListItemText
                                  primary={suggestion.testName}
                                  secondary={
                                    <>
                                      <Typography component="span" variant="body2" color="text.primary">
                                        {new Date(suggestion.timestamp * 1000).toLocaleString()}
                                      </Typography>
                                      {suggestion.notes && ` — ${suggestion.notes}`}
                                      {suggestion.ipfsHash && (
                                        <Typography component="div" variant="caption" display="block">
                                          IPFS: {suggestion.ipfsHash}
                                        </Typography>
                                      )}
                                    </>
                                  }
                                />
                              </ListItem>
                            ))}
                        </List>
                      ) : (
                        <Typography variant="body1" color="textSecondary">
                          No test suggestions found.
                        </Typography>
                      )}
                    </Grid>
                  </Grid>
                </Paper>

                {/* Prescription Section */}
                <Paper elevation={3} sx={{ p: 3 }}>
                  <Typography variant="h5" gutterBottom>
                    <MedicalServicesIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
                    Prescription Management
                  </Typography>
                  
                  <Grid container spacing={3}>
                    <Grid item xs={12} md={6}>
                      <Typography variant="h6" gutterBottom>
                        Provide New Prescription
                      </Typography>
                      <TextField
                        fullWidth
                        label="Prescription*"
                        multiline
                        rows={4}
                        value={prescriptionForm.prescription}
                        onChange={(e) => setPrescriptionForm({ ...prescriptionForm, prescription: e.target.value })}
                        sx={{ mb: 2 }}
                      />
                      <TextField
                        fullWidth
                        label="Notes"
                        multiline
                        rows={2}
                        value={prescriptionForm.notes}
                        onChange={(e) => setPrescriptionForm({ ...prescriptionForm, notes: e.target.value })}
                        sx={{ mb: 2 }}
                      />
                      <TextField
                        fullWidth
                        label="IPFS Hash (Optional)"
                        value={prescriptionForm.ipfsHash}
                        onChange={(e) => setPrescriptionForm({ ...prescriptionForm, ipfsHash: e.target.value })}
                        sx={{ mb: 2 }}
                        placeholder="Qm..."
                      />
                      <Button
                        variant="contained"
                        color="primary"
                        onClick={providePrescription}
                        disabled={!prescriptionForm.prescription || loading.providePrescription}
                        startIcon={loading.providePrescription ? <CircularProgress size={20} /> : <NoteAddIcon />}
                      >
                        {loading.providePrescription ? "Submitting..." : "Submit Prescription"}
                      </Button>
                    </Grid>

                    <Grid item xs={12} md={6}>
                      <Typography variant="h6" gutterBottom>
                        Previous Prescriptions ({patientSearch.suggestions.filter(s => s.prescription).length})
                      </Typography>
                      {patientSearch.suggestions.filter(s => s.prescription).length > 0 ? (
                        <List dense>
                          {patientSearch.suggestions
                            .filter(s => s.prescription)
                            .map((suggestion, index) => (
                              <ListItem key={index}>
                                <ListItemText
                                  primary={`Prescription #${index + 1}`}
                                  secondary={
                                    <>
                                      <Typography component="span" variant="body2" color="text.primary">
                                        {new Date(suggestion.timestamp * 1000).toLocaleString()}
                                      </Typography>
                                      {` — ${suggestion.prescription}`}
                                      {suggestion.notes && (
                                        <Typography component="div" variant="caption">
                                          Notes: {suggestion.notes}
                                        </Typography>
                                      )}
                                      {suggestion.ipfsHash && (
                                        <Typography component="div" variant="caption" display="block">
                                          IPFS: {suggestion.ipfsHash}
                                        </Typography>
                                      )}
                                    </>
                                  }
                                />
                              </ListItem>
                            ))}
                        </List>
                      ) : (
                        <Typography variant="body1" color="textSecondary">
                          No prescriptions found.
                        </Typography>
                      )}
                    </Grid>
                  </Grid>
                </Paper>
              </>
            )}

            {/* Record Details Dialog */}
            <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="md" fullWidth>
              <DialogTitle>Record Details</DialogTitle>
              <DialogContent>
                <Typography variant="body1" style={{ wordBreak: 'break-all' }}>
                  {dialogContent}
                </Typography>
              </DialogContent>
              <DialogActions>
                <Button onClick={() => setOpenDialog(false)}>Close</Button>
              </DialogActions>
            </Dialog>
          </>
        )}
      </Box>
    </Container>
  );
};

export default DoctorDashboard;