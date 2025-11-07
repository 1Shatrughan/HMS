import React, { useState, useEffect } from 'react';
import { 
  initWeb3,
  getContract,
  getCurrentAccount
} from '../utils/web3';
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
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tabs,
  Tab
} from '@mui/material';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import DescriptionIcon from '@mui/icons-material/Description';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import RequestPageIcon from '@mui/icons-material/RequestPage';
import BusinessIcon from '@mui/icons-material/Business';
import BadgeIcon from '@mui/icons-material/Badge';

const InsuranceDashboard = () => {
  const [web3, setWeb3] = useState(null);
  const [account, setAccount] = useState("");
  const [contracts, setContracts] = useState(null);
  const [loading, setLoading] = useState({
    page: true,
    register: false,
    search: false,
    fileClaim: false,
    processClaim: false
  });
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [activeTab, setActiveTab] = useState(0);

  // Insurance provider data
  const [insuranceData, setInsuranceData] = useState({
    isRegistered: false,
    companyName: "",
    companyAddress: "",
    licenseNumber: "",
    uniqueId: ""
  });

  // Patient search and claims
  const [patientSearch, setPatientSearch] = useState({
    address: "",
    patientInfo: null,
    records: [],
    claims: []
  });

  // Claim management
  const [claimForm, setClaimForm] = useState({
    medicalCondition: "",
    treatmentDetails: "",
    amount: "",
    notes: ""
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

        // Check if insurance provider is registered
        const insuranceContract = getContractSafe('insuranceContract');
        const provider = await insuranceContract.methods.insuranceProviders(currentAccount).call();
        
        if (provider.isRegistered) {
          setInsuranceData({
            isRegistered: true,
            companyName: provider.companyName,
            companyAddress: provider.companyAddress,
            licenseNumber: provider.licenseNumber,
            uniqueId: provider.uniqueId.toString()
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
          // Reload insurance data when account changes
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

  // Register insurance provider
  const registerInsuranceProvider = async () => {
    try {
      if (!insuranceData.companyName || !insuranceData.licenseNumber || !insuranceData.uniqueId) {
        setError("Company name, license number, and unique ID are required");
        return;
      }

      setLoading(prev => ({ ...prev, register: true }));
      const insuranceContract = getContractSafe('insuranceContract');
      
      await insuranceContract.methods.registerInsuranceProvider(
        insuranceData.companyName,
        insuranceData.companyAddress || "Not specified",
        insuranceData.licenseNumber,
        insuranceData.uniqueId
      ).send({ from: account });

      setInsuranceData(prev => ({
        ...prev,
        isRegistered: true
      }));
      setSuccess("Insurance provider registered successfully!");
      setLoading(prev => ({ ...prev, register: false }));
    } catch (err) {
      console.error("Registration error:", err);
      setError(`Registration failed: ${err.reason || err.message}`);
      setLoading(prev => ({ ...prev, register: false }));
    }
  };

  // Search for patient records
  const searchPatientRecords = async () => {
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
      const insuranceContract = getContractSafe('insuranceContract');
      
      // Check if patient exists
      const patient = await patientContract.methods
        .patients(patientSearch.address)
        .call();
        
      if (!patient.isRegistered) {
        throw new Error("Patient not registered in the system");
      }

      // Check if insurance provider has access
      const hasAccess = await accessControlContract.methods
        .hasInsuranceAccess(patientSearch.address, account)
        .call();

      if (!hasAccess) {
        throw new Error("You don't have access to this patient's records. The patient must grant you access first.");
      }

      // Get patient basic info
      const patientInfo = await patientContract.methods
        .getPatientInfo(patientSearch.address)
        .call({ from: account });

      // Get patient records
      const records = await patientContract.methods
        .getMedicalRecords(patientSearch.address)
        .call({ from: account });

      // Get patient claims
      let claims = [];
      try {
        claims = await insuranceContract.methods
          .getPatientClaims(patientSearch.address)
          .call({ from: account });
      } catch (err) {
        console.warn("Could not load claims:", err.message);
      }

      setPatientSearch({
        ...patientSearch,
        patientInfo: {
          name: patientInfo.name,
          gender: patientInfo.gender,
          physicalAddress: patientInfo.physicalAddress
        },
        records: records.map(r => r.toString()),
        claims: claims.map(claim => ({
          claimId: claim.claimId.toString(),
          medicalCondition: claim.medicalCondition,
          treatmentDetails: claim.treatmentDetails,
          amountClaimed: claim.amountClaimed.toString(),
          notes: claim.notes,
          isApproved: claim.isApproved,
          timestamp: Number(claim.timestamp)
        }))
      });
      setSuccess("Patient data loaded successfully!");
      setLoading(prev => ({ ...prev, search: false }));
    } catch (err) {
      console.error("Search patient error:", err);
      setError(`Failed to search patient: ${err.message}`);
      setLoading(prev => ({ ...prev, search: false }));
    }
  };

  // File a new claim
  const fileClaim = async () => {
    try {
      if (!patientSearch.address || !claimForm.medicalCondition || !claimForm.amount) {
        throw new Error("Required fields: patient address, medical condition, and amount");
      }

      setLoading(prev => ({ ...prev, fileClaim: true }));
      const insuranceContract = getContractSafe('insuranceContract');
      
      await insuranceContract.methods.fileClaim(
        patientSearch.address,
        claimForm.medicalCondition,
        claimForm.treatmentDetails || "",
        claimForm.amount,
        claimForm.notes || ""
      ).send({ from: account });

      // Refresh claims
      const claims = await insuranceContract.methods
        .getPatientClaims(patientSearch.address)
        .call({ from: account });

      setPatientSearch(prev => ({
        ...prev,
        claims: claims.map(claim => ({
          claimId: claim.claimId.toString(),
          medicalCondition: claim.medicalCondition,
          treatmentDetails: claim.treatmentDetails,
          amountClaimed: claim.amountClaimed.toString(),
          notes: claim.notes,
          isApproved: claim.isApproved,
          timestamp: Number(claim.timestamp)
        }))
      }));
      setSuccess("Claim filed successfully!");
      setClaimForm({
        medicalCondition: "",
        treatmentDetails: "",
        amount: "",
        notes: ""
      });
      setLoading(prev => ({ ...prev, fileClaim: false }));
    } catch (err) {
      console.error("File claim error:", err);
      setError(`Failed to file claim: ${err.reason || err.message}`);
      setLoading(prev => ({ ...prev, fileClaim: false }));
    }
  };

  // Process claim (approve/reject)
  const processClaim = async (claimId, approve) => {
    try {
      if (!patientSearch.address) {
        throw new Error("No patient selected");
      }

      setLoading(prev => ({ ...prev, processClaim: true }));
      const insuranceContract = getContractSafe('insuranceContract');
      
      if (approve) {
        await insuranceContract.methods
          .approveClaim(claimId)
          .send({ from: account });
        setSuccess(`Claim #${claimId} approved successfully!`);
      } else {
        await insuranceContract.methods
          .rejectClaim(claimId, "Claim denied by insurance provider")
          .send({ from: account });
        setSuccess(`Claim #${claimId} rejected.`);
      }

      // Refresh claims
      const claims = await insuranceContract.methods
        .getPatientClaims(patientSearch.address)
        .call({ from: account });

      setPatientSearch(prev => ({
        ...prev,
        claims: claims.map(claim => ({
          claimId: claim.claimId.toString(),
          medicalCondition: claim.medicalCondition,
          treatmentDetails: claim.treatmentDetails,
          amountClaimed: claim.amountClaimed.toString(),
          notes: claim.notes,
          isApproved: claim.isApproved,
          timestamp: Number(claim.timestamp)
        }))
      }));
      setLoading(prev => ({ ...prev, processClaim: false }));
    } catch (err) {
      console.error("Process claim error:", err);
      setError(`Failed to process claim: ${err.reason || err.message}`);
      setLoading(prev => ({ ...prev, processClaim: false }));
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
      claims: []
    });
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  if (loading.page) {
    return (
      <Container maxWidth="md" style={{ textAlign: 'center', marginTop: '2rem' }}>
        <CircularProgress />
        <Typography variant="h6" style={{ marginTop: '1rem' }}>
          Loading insurance dashboard...
        </Typography>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg">
      <Box my={4}>
        <Typography variant="h3" component="h1" gutterBottom>
          Insurance Provider Dashboard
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

        {!insuranceData.isRegistered ? (
          <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
            <Typography variant="h5" gutterBottom>
              Insurance Provider Registration
            </Typography>
            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Company Name*"
                  value={insuranceData.companyName}
                  onChange={(e) => setInsuranceData({ ...insuranceData, companyName: e.target.value })}
                  InputProps={{
                    startAdornment: (
                      <BusinessIcon color="action" sx={{ mr: 1 }} />
                    ),
                  }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Company Address"
                  value={insuranceData.companyAddress}
                  onChange={(e) => setInsuranceData({ ...insuranceData, companyAddress: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="License Number*"
                  value={insuranceData.licenseNumber}
                  onChange={(e) => setInsuranceData({ ...insuranceData, licenseNumber: e.target.value })}
                  InputProps={{
                    startAdornment: (
                      <VerifiedUserIcon color="action" sx={{ mr: 1 }} />
                    ),
                  }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Unique ID*"
                  value={insuranceData.uniqueId}
                  onChange={(e) => setInsuranceData({ ...insuranceData, uniqueId: e.target.value })}
                  InputProps={{
                    startAdornment: (
                      <BadgeIcon color="action" sx={{ mr: 1 }} />
                    ),
                  }}
                />
              </Grid>
              <Grid item xs={12}>
                <Button
                  variant="contained"
                  color="primary"
                  onClick={registerInsuranceProvider}
                  disabled={!insuranceData.companyName || !insuranceData.licenseNumber || !insuranceData.uniqueId || loading.register}
                  startIcon={loading.register ? <CircularProgress size={20} /> : null}
                >
                  {loading.register ? "Registering..." : "Register Insurance Provider"}
                </Button>
              </Grid>
            </Grid>
          </Paper>
        ) : (
          <>
            <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
              <Typography variant="h5" gutterBottom>
                Welcome, {insuranceData.companyName}
              </Typography>
              <Typography variant="body1" gutterBottom>
                <strong>License Number:</strong> {insuranceData.licenseNumber}
              </Typography>
              <Typography variant="body1" gutterBottom>
                <strong>Company Address:</strong> {insuranceData.companyAddress}
              </Typography>
              <Typography variant="body1">
                <strong>Insurance Provider ID:</strong> {insuranceData.uniqueId}
              </Typography>
            </Paper>

            {/* Patient Search Section */}
            <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <Typography variant="h5" gutterBottom>
                  <VerifiedUserIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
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
                    onClick={searchPatientRecords}
                    disabled={!patientSearch.address || loading.search}
                    startIcon={loading.search ? <CircularProgress size={20} /> : <VerifiedUserIcon />}
                  >
                    {loading.search ? "Searching..." : "Search Records"}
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
              /* Claims Management Section */
              <Paper elevation={3} sx={{ p: 3 }}>
                <Typography variant="h5" gutterBottom>
                  <RequestPageIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
                  Claims Management
                </Typography>
                
                <Tabs value={activeTab} onChange={handleTabChange} sx={{ mb: 3 }}>
                  <Tab label="File New Claim" />
                  <Tab label={`Manage Claims (${patientSearch.claims.length})`} />
                </Tabs>

                {activeTab === 0 ? (
                  <Grid container spacing={3}>
                    <Grid item xs={12}>
                      <TextField
                        fullWidth
                        label="Medical Condition*"
                        value={claimForm.medicalCondition}
                        onChange={(e) => setClaimForm({ ...claimForm, medicalCondition: e.target.value })}
                        sx={{ mb: 2 }}
                      />
                      <TextField
                        fullWidth
                        label="Treatment Details"
                        multiline
                        rows={3}
                        value={claimForm.treatmentDetails}
                        onChange={(e) => setClaimForm({ ...claimForm, treatmentDetails: e.target.value })}
                        sx={{ mb: 2 }}
                      />
                      <TextField
                        fullWidth
                        label="Amount Claimed (ETH)*"
                        type="number"
                        value={claimForm.amount}
                        onChange={(e) => setClaimForm({ ...claimForm, amount: e.target.value })}
                        sx={{ mb: 2 }}
                      />
                      <TextField
                        fullWidth
                        label="Notes"
                        multiline
                        rows={2}
                        value={claimForm.notes}
                        onChange={(e) => setClaimForm({ ...claimForm, notes: e.target.value })}
                        sx={{ mb: 2 }}
                      />
                      <Button
                        variant="contained"
                        color="primary"
                        onClick={fileClaim}
                        disabled={!claimForm.medicalCondition || !claimForm.amount || loading.fileClaim}
                        startIcon={loading.fileClaim ? <CircularProgress size={20} /> : <RequestPageIcon />}
                      >
                        {loading.fileClaim ? "Filing Claim..." : "File Claim"}
                      </Button>
                    </Grid>
                  </Grid>
                ) : (
                  <Grid container spacing={3}>
                    <Grid item xs={12}>
                      <Typography variant="h6" gutterBottom>
                        Patient Claims
                      </Typography>
                      {patientSearch.claims.length > 0 ? (
                        <Table>
                          <TableHead>
                            <TableRow>
                              <TableCell>Claim ID</TableCell>
                              <TableCell>Condition</TableCell>
                              <TableCell>Amount (ETH)</TableCell>
                              <TableCell>Date</TableCell>
                              <TableCell>Status</TableCell>
                              <TableCell>Actions</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {patientSearch.claims.map((claim) => (
                              <TableRow key={claim.claimId}>
                                <TableCell>{claim.claimId}</TableCell>
                                <TableCell>{claim.medicalCondition}</TableCell>
                                <TableCell>{claim.amountClaimed}</TableCell>
                                <TableCell>
                                  {new Date(claim.timestamp * 1000).toLocaleDateString()}
                                </TableCell>
                                <TableCell>
                                  <Chip
                                    label={claim.isApproved ? "Approved" : "Pending"}
                                    color={claim.isApproved ? "success" : "warning"}
                                    size="small"
                                  />
                                </TableCell>
                                <TableCell>
                                  {!claim.isApproved && (
                                    <>
                                      <Button
                                        size="small"
                                        color="success"
                                        startIcon={<CheckCircleIcon />}
                                        onClick={() => processClaim(claim.claimId, true)}
                                        disabled={loading.processClaim}
                                        sx={{ mr: 1 }}
                                      >
                                        Approve
                                      </Button>
                                      <Button
                                        size="small"
                                        color="error"
                                        startIcon={<CancelIcon />}
                                        onClick={() => processClaim(claim.claimId, false)}
                                        disabled={loading.processClaim}
                                      >
                                        Reject
                                      </Button>
                                    </>
                                  )}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      ) : (
                        <Typography variant="body1" color="textSecondary">
                          No claims found for this patient.
                        </Typography>
                      )}
                    </Grid>
                  </Grid>
                )}
              </Paper>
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

export default InsuranceDashboard;