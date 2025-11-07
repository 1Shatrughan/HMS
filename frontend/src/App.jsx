import React, { useState, useEffect } from 'react';
import { 
  initWeb3,
  getContract,
  getCurrentAccount
} from './utils/web3';
import PatientDashboard from './components/Patient';
import DoctorDashboard  from './components/Doctor';
import LabTechnicianDashboard  from './components/LabTechnician';
import InsuranceDashboard  from './components/Insurance';
import {
  Container,
  AppBar,
  Toolbar,
  Typography,
  Box,
  Button,
  CircularProgress,
  Alert,
  Paper,
  Tabs,
  Tab,
  Grid,
  Chip,
  Divider,
  List,
  ListItem,
  ListItemText,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material';
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';
import PersonIcon from '@mui/icons-material/Person';
import ScienceIcon from '@mui/icons-material/Science';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import InfoIcon from '@mui/icons-material/Info';

function App() {
  const [web3, setWeb3] = useState(null);
  const [contracts, setContracts] = useState(null);
  const [account, setAccount] = useState('');
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState({
    page: true,
    contracts: false
  });
  const [error, setError] = useState(null);
  const [networkInfo, setNetworkInfo] = useState(null);
  const [openNetworkDialog, setOpenNetworkDialog] = useState(false);
  const [contractAddresses, setContractAddresses] = useState({});

  // Initialize Web3 and contracts
  useEffect(() => {
    const initialize = async () => {
      try {
        setLoading(prev => ({ ...prev, page: true }));
        
        const { web3: web3Instance, contracts: contractInstances } = await initWeb3();
        const currentAccount = await getCurrentAccount();
        const networkId = await web3Instance.eth.net.getId();
        
        setWeb3(web3Instance);
        setContracts(contractInstances);
        setAccount(currentAccount);
        
        // Extract contract addresses
        const addresses = {};
        if (contractInstances) {
          Object.keys(contractInstances).forEach(key => {
            if (contractInstances[key] && contractInstances[key]._address) {
              addresses[key] = contractInstances[key]._address;
            }
          });
        }
        setContractAddresses(addresses);

        // Set network info
        setNetworkInfo({
          networkId,
          isSupported: [1337, 5777, 5, 11155111, 31337].includes(networkId), // Local, Ganache, Goerli, Sepolia, Hardhat
          networkName: getNetworkName(networkId)
        });

        // Listen for account changes
        if (window.ethereum) {
          window.ethereum.on('accountsChanged', (accounts) => {
            if (accounts.length > 0) {
              setAccount(accounts[0]);
            } else {
              setAccount('');
              setError('Please connect your MetaMask wallet');
            }
          });
          
          // Listen for chain changes
          window.ethereum.on('chainChanged', (chainId) => {
            window.location.reload();
          });
        }

        setLoading(prev => ({ ...prev, page: false }));
      } catch (err) {
        console.error("App initialization error:", err);
        setError(`Failed to initialize application: ${err.message}`);
        setLoading(prev => ({ ...prev, page: false }));
      }
    };

    initialize();

    return () => {
      // Clean up event listeners
      if (window.ethereum) {
        window.ethereum.removeAllListeners('accountsChanged');
        window.ethereum.removeAllListeners('chainChanged');
      }
    };
  }, []);

  // Helper function to get network name
  const getNetworkName = (networkId) => {
    const networks = {
      1: 'Ethereum Mainnet',
      3: 'Ropsten',
      4: 'Rinkeby',
      5: 'Goerli',
      42: 'Kovan',
      11155111: 'Sepolia',
      1337: 'Localhost 1337',
      5777: 'Ganache',
      31337: 'Hardhat'
    };
    return networks[networkId] || `Unknown Network (${networkId})`;
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  const handleNetworkDialogOpen = () => {
    setOpenNetworkDialog(true);
  };

  const handleNetworkDialogClose = () => {
    setOpenNetworkDialog(false);
  };

  const connectWallet = async () => {
    try {
      setError(null);
      if (window.ethereum) {
        await window.ethereum.request({ method: 'eth_requestAccounts' });
        window.location.reload();
      } else {
        setError('MetaMask is not installed. Please install it to use this application.');
      }
    } catch (err) {
      console.error("Wallet connection error:", err);
      setError(`Failed to connect wallet: ${err.message}`);
    }
  };

  if (loading.page) {
    return (
      <Container maxWidth="md" style={{ textAlign: 'center', marginTop: '2rem' }}>
        <CircularProgress />
        <Typography variant="h6" style={{ marginTop: '1rem' }}>
          Connecting to blockchain...
        </Typography>
      </Container>
    );
  }

  if (!account) {
    return (
      <Container maxWidth="md" style={{ textAlign: 'center', marginTop: '2rem' }}>
        <LocalHospitalIcon sx={{ fontSize: 64, color: 'primary.main', mb: 2 }} />
        <Typography variant="h4" gutterBottom>
          Blockchain Healthcare System
        </Typography>
        <Typography variant="body1" color="textSecondary" sx={{ mb: 3 }}>
          Secure, decentralized healthcare management on the blockchain
        </Typography>
        
        {error && (
          <Alert severity="error" sx={{ mb: 2, textAlign: 'left' }}>
            {error}
          </Alert>
        )}
        
        <Button 
          variant="contained" 
          size="large"
          onClick={connectWallet}
          startIcon={<AccountBalanceWalletIcon />}
          sx={{ mb: 2 }}
        >
          Connect MetaMask Wallet
        </Button>
        
        <Typography variant="body2" color="textSecondary">
          Please make sure MetaMask is installed and connected to a supported network
        </Typography>
      </Container>
    );
  }

  if (error && !account) {
    return (
      <Container maxWidth="md" style={{ textAlign: 'center', marginTop: '2rem' }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
        <Button 
          variant="contained" 
          onClick={connectWallet}
          startIcon={<AccountBalanceWalletIcon />}
        >
          Connect Wallet
        </Button>
      </Container>
    );
  }

  return (
    <Box sx={{ flexGrow: 1, minHeight: '100vh', backgroundColor: '#f5f5f5' }}>
      <AppBar position="static" color="primary" elevation={2}>
        <Toolbar>
          <LocalHospitalIcon sx={{ mr: 2 }} />
          <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontWeight: 'bold' }}>
            Blockchain Healthcare System
          </Typography>
          
          <Chip 
            icon={<PersonIcon />}
            label={`${account.substring(0, 6)}...${account.substring(38)}`}
            color="secondary"
            variant="outlined"
            sx={{ mr: 2, color: 'white', borderColor: 'white' }}
          />
          
          <Button 
            color="inherit" 
            onClick={handleNetworkDialogOpen}
            startIcon={<InfoIcon />}
            sx={{ border: '1px solid rgba(255,255,255,0.3)' }}
          >
            Network Info
          </Button>
        </Toolbar>
      </AppBar>

      <Container maxWidth="xl" sx={{ mt: 4, pb: 4 }}>
        {error && (
          <Alert 
            severity="error" 
            onClose={() => setError(null)}
            sx={{ mb: 3 }}
          >
            {error}
          </Alert>
        )}

        <Paper elevation={2} sx={{ mb: 4, borderRadius: 2 }}>
          <Tabs 
            value={activeTab} 
            onChange={handleTabChange}
            variant="fullWidth"
            sx={{
              '& .MuiTab-root': {
                py: 2,
                fontSize: '1rem',
                fontWeight: '500'
              }
            }}
          >
            <Tab 
              icon={<PersonIcon />} 
              iconPosition="start"
              label="Patient Dashboard" 
            />
            <Tab 
              icon={<MedicalServicesIcon />} 
              iconPosition="start"
              label="Doctor Dashboard" 
            />
            <Tab 
              icon={<ScienceIcon />} 
              iconPosition="start"
              label="Lab Technician Dashboard" 
            />
            <Tab 
              icon={<AccountBalanceWalletIcon />} 
              iconPosition="start"
              label="Insurance Provider Dashboard" 
            />
          </Tabs>
        </Paper>

        <Box sx={{ mt: 2 }}>
          {activeTab === 0 && (
            <PatientDashboard 
              web3={web3}
              contracts={contracts}
              account={account}
            />
          )}
          {activeTab === 1 && (
            <DoctorDashboard 
              web3={web3}
              contracts={contracts}
              account={account}
            />
          )}
          {activeTab === 2 && (
            <LabTechnicianDashboard 
              web3={web3}
              contracts={contracts}
              account={account}
            />
          )}
          {activeTab === 3 && (
            <InsuranceDashboard 
              web3={web3}
              contracts={contracts}
              account={account}
            />
          )}
        </Box>
      </Container>

      {/* Network Info Dialog */}
      <Dialog 
        open={openNetworkDialog} 
        onClose={handleNetworkDialogClose}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          <Box display="flex" alignItems="center">
            <InfoIcon sx={{ mr: 1 }} />
            Network Information
          </Box>
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <Typography variant="h6" gutterBottom color="primary">
                Connection Status
              </Typography>
              <Typography variant="body1" gutterBottom>
                <strong>Connected Account:</strong> {account}
              </Typography>
              <Typography variant="body1" gutterBottom>
                <strong>Network:</strong> {networkInfo?.networkName}
              </Typography>
              <Typography variant="body1" gutterBottom>
                <strong>Network ID:</strong> {networkInfo?.networkId}
              </Typography>
              <Chip 
                label={networkInfo?.isSupported ? "Supported Network" : "Unsupported Network"}
                color={networkInfo?.isSupported ? "success" : "error"}
                size="small"
                sx={{ mt: 1 }}
              />
            </Grid>
            
            <Grid item xs={12}>
              <Divider sx={{ my: 2 }} />
              <Typography variant="h6" gutterBottom color="primary">
                Smart Contract Addresses
              </Typography>
              {Object.keys(contractAddresses).length > 0 ? (
                <List dense sx={{ backgroundColor: 'grey.50', borderRadius: 1 }}>
                  {Object.entries(contractAddresses).map(([name, address]) => (
                    <ListItem key={name} divider>
                      <ListItemText
                        primary={
                          <Typography variant="subtitle2" fontWeight="bold">
                            {name}
                          </Typography>
                        }
                        secondary={
                          <Typography 
                            variant="body2" 
                            fontFamily="monospace" 
                            sx={{ wordBreak: 'break-all' }}
                          >
                            {address}
                          </Typography>
                        }
                      />
                    </ListItem>
                  ))}
                </List>
              ) : (
                <Typography variant="body2" color="textSecondary">
                  No contract addresses available. Contracts may not be deployed.
                </Typography>
              )}
            </Grid>

            <Grid item xs={12}>
              <Divider sx={{ my: 2 }} />
              <Typography variant="body2" color="textSecondary">
                <strong>Supported Networks:</strong> Localhost (1337), Ganache (5777), Goerli (5), Sepolia (11155111), Hardhat (31337)
              </Typography>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleNetworkDialogClose}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default App;