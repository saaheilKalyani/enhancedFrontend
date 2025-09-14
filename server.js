const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const ethers = require('ethers');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware - Fix CORS to allow your frontend origin
app.use(cors({
  origin: ['http://127.0.0.1:5500', 'http://localhost:3000', 'http://localhost:5500'],
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// Enhanced session configuration
app.use(session({
  secret: 'simple-test-secret',
  resave: true,
  saveUninitialized: true,
  cookie: { 
    secure: false,
    maxAge: 24 * 60 * 60 * 1000
  }
}));

// Contract ABI and address
const contractABI = require('./contractABI.json');
const contractAddress = process.env.CONTRACT_ADDRESS;

// Initialize provider
const provider = new ethers.providers.JsonRpcProvider(process.env.RPC_URL || 'http://127.0.0.1:7545');

// Store user sessions with their signers
const userSessions = new Map();

// Debug middleware to log session info
app.use((req, res, next) => {
  console.log('Session ID:', req.sessionID);
  console.log('Session data:', req.session);
  next();
});

// Test connection endpoint
app.get('/api/test', (req, res) => {
  res.json({ success: true, message: 'Backend is running!' });
});

// Connect to blockchain
app.post('/api/connect', async (req, res) => {
  try {
    const network = await provider.getNetwork();
    const blockNumber = await provider.getBlockNumber();
    
    req.session.rpcUrl = process.env.RPC_URL || 'http://127.0.0.1:7545';
    req.session.contractAddress = contractAddress;
    
    // Save session explicitly
    req.session.save((err) => {
      if (err) {
        console.error('Session save error:', err);
        return res.status(500).json({ success: false, message: 'Session error' });
      }
      
      res.json({ 
        success: true, 
        message: 'Connected to blockchain',
        network: network.name,
        blockNumber: blockNumber,
        rpcUrl: req.session.rpcUrl,
        contractAddress: req.session.contractAddress
      });
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Register user - MISSING ROUTE
app.post('/api/register', async (req, res) => {
  try {
    const { privateKey, username, phone, email } = req.body;
    
    if (!privateKey || !username) {
      return res.status(400).json({ success: false, message: 'Private key and username are required' });
    }
    
    // Create wallet from private key
    const wallet = new ethers.Wallet(privateKey, provider);
    const address = wallet.address;
    
    // Check if user is already registered
    const contract = new ethers.Contract(contractAddress, contractABI, provider);
    const [existingUsername, status] = await contract.loginPanel(address);
    
    if (status.toString() !== '0') {
      return res.status(400).json({ success: false, message: 'User already registered' });
    }
    
    // Register user on blockchain
    const contractWithSigner = new ethers.Contract(contractAddress, contractABI, wallet);
    const tx = await contractWithSigner.RegisterUserAccount(username, phone || '', email || '');
    await tx.wait();
    
    // Store user session
    req.session.user = {
      address,
      username,
      phone: phone || '',
      email: email || '',
      privateKey: privateKey
    };
    
    userSessions.set(req.sessionID, {
      signer: wallet,
      address,
      username,
      privateKey: privateKey
    });
    
    req.session.save((err) => {
      if (err) {
        console.error('Session save error:', err);
        return res.status(500).json({ success: false, message: 'Session error' });
      }
      
      // Set cookies
      res.cookie('userAddress', address, { 
        maxAge: 24 * 60 * 60 * 1000, 
        httpOnly: false,
        sameSite: 'lax'
      });
      res.cookie('userLoggedIn', 'true', { 
        maxAge: 24 * 60 * 60 * 1000, 
        httpOnly: false,
        sameSite: 'lax'
      });
      
      res.json({ 
        success: true, 
        message: 'Registration successful',
        user: { address, username, phone, email }
      });
    });
    
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Login with private key - UPDATED
app.post('/api/login', async (req, res) => {
  try {
    const { privateKey } = req.body;
    
    console.log('=== LOGIN ATTEMPT START ===');
    console.log('Private key received:', privateKey ? 'YES' : 'NO');
    console.log('Session ID:', req.sessionID);
    console.log('Initial session:', req.session);
    
    if (!privateKey) {
      return res.status(400).json({ success: false, message: 'Private key is required' });
    }
    
    // Create wallet
    console.log('Creating wallet...');
    const wallet = new ethers.Wallet(privateKey, provider);
    const address = wallet.address;
    console.log('Wallet address:', address);
    
    // Check registration - but let's skip this for now to test session saving
    console.log('Skipping blockchain check for debug...');
    
    // Create user data
    const userData = {
      address: address,
      username: 'TestUser',
      phone: '1234567890',
      email: 'test@example.com',
      privateKey: privateKey
    };
    
    console.log('Setting session user data:', userData);
    
    // Set session data
    req.session.user = userData;
    
    console.log('Session after setting user:', req.session);
    console.log('req.session.user:', req.session.user);
    
    // Store in memory map
    userSessions.set(req.sessionID, {
      signer: wallet,
      address: address,
      username: 'TestUser',
      privateKey: privateKey
    });
    
    console.log('UserSessions map size after set:', userSessions.size);
    console.log('UserSessions has session:', userSessions.has(req.sessionID));
    
    // Force session save
    req.session.save((err) => {
      if (err) {
        console.error('SESSION SAVE ERROR:', err);
        return res.status(500).json({ success: false, message: 'Session save failed: ' + err.message });
      }
      
      console.log('Session saved successfully');
      console.log('Final session state:', req.session);
      
      // Set cookies
      res.cookie('userAddress', address, { 
        maxAge: 24 * 60 * 60 * 1000, 
        httpOnly: false,
        sameSite: 'lax'
      });
      res.cookie('userLoggedIn', 'true', { 
        maxAge: 24 * 60 * 60 * 1000, 
        httpOnly: false,
        sameSite: 'lax'
      });
      res.cookie('userPrivateKey', privateKey, { 
        maxAge: 24 * 60 * 60 * 1000, 
        httpOnly: false,
        sameSite: 'lax'
      });
      
      console.log('Cookies set, sending response');
      
      res.json({ 
        success: true, 
        message: 'Login successful',
        user: userData
      });
      
      console.log('=== LOGIN ATTEMPT END ===');
    });
    
  } catch (error) {
    console.error('LOGIN ERROR:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Middleware to check authentication for protected routes
app.use('/api/rides', (req, res, next) => {
  console.log('=== RIDES AUTH CHECK ===');
  console.log('Session ID:', req.sessionID);
  
  const sessionData = userSessions.get(req.sessionID);
  
  if (!sessionData && !req.session.user) {
    console.log('No authentication found');
    return res.status(401).json({ success: false, message: 'Not authenticated. Please login again.' });
  }
  
  // If we have session data but no userSessions entry, recreate it
  if (req.session.user && !sessionData) {
    console.log('Recreating session from stored data');
    try {
      const wallet = new ethers.Wallet(req.session.user.privateKey, provider);
      userSessions.set(req.sessionID, {
        signer: wallet,
        address: req.session.user.address,
        username: req.session.user.username,
        privateKey: req.session.user.privateKey
      });
      console.log('Session recreated');
    } catch (error) {
      console.error('Error recreating session:', error);
      return res.status(401).json({ success: false, message: 'Session recovery failed. Please login again.' });
    }
  }
  
  console.log('Authentication successful');
  next();
});

// Add a ride - UPDATED with better session handling
app.post('/api/rides', async (req, res) => {
  try {
    console.log('=== RIDE PUBLISHING REQUEST ===');
    console.log('Request body:', req.body);
    console.log('User session:', req.userSession);
    
    const { from, to, date, time, price, seats, vehicleType } = req.body;
    
    // Validate inputs
    if (!from || !to || !date || !time || !price || !seats || !vehicleType) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }
    
    // Get session data (attached by middleware)
    const sessionData = req.userSession;
    
    if (!sessionData || !sessionData.signer) {
      console.error('No session data available for ride publishing');
      return res.status(401).json({ 
        success: false, 
        message: 'Session expired. Please login again.' 
      });
    }
    
    console.log('Publishing ride for user:', sessionData.address);
    
    // Create contract instance with signer
    const contract = new ethers.Contract(contractAddress, contractABI, sessionData.signer);
    
    // Validate price format (should be in wei)
    let priceInWei;
    try {
      priceInWei = ethers.BigNumber.from(price.toString());
    } catch (error) {
      return res.status(400).json({ success: false, message: 'Invalid price format' });
    }
    
    console.log('Contract call parameters:', {
      from, to, date, time, 
      priceInWei: priceInWei.toString(), 
      seats: parseInt(seats), 
      vehicleType
    });
    
    // Call contract method
    const tx = await contract.AddRide(
      from, 
      to, 
      date, 
      time, 
      priceInWei, 
      parseInt(seats), 
      vehicleType,
      {
        gasLimit: ethers.utils.parseUnits('500000', 'wei') // Set gas limit
      }
    );
    
    console.log('Transaction hash:', tx.hash);
    
    // Wait for confirmation
    const receipt = await tx.wait();
    console.log('Transaction confirmed:', receipt.transactionHash);
    
    res.json({ 
      success: true, 
      message: 'Ride published successfully',
      txHash: tx.hash,
      blockNumber: receipt.blockNumber
    });
    
  } catch (error) {
    console.error('Ride publishing error details:', {
      message: error.message,
      code: error.code,
      stack: error.stack
    });
    
    // Provide specific error messages
    let errorMessage = 'Failed to publish ride: ';
    
    if (error.message.includes('insufficient funds')) {
      errorMessage += 'Insufficient funds for gas fees';
    } else if (error.message.includes('user rejected')) {
      errorMessage += 'Transaction was rejected';
    } else if (error.message.includes('nonce')) {
      errorMessage += 'Transaction nonce error. Please try again';
    } else if (error.code === 'UNPREDICTABLE_GAS_LIMIT') {
      errorMessage += 'Contract execution would fail. Check your input data';
    } else {
      errorMessage += error.message;
    }
    
    res.status(500).json({ success: false, message: errorMessage });
  }
});

// Get rides for passengers (rides they can book)
app.get('/api/rides', async (req, res) => {
  try {
    const sessionData = userSessions.get(req.sessionID) || 
                       (req.session.user ? { address: req.session.user.address } : null);
    
    if (!sessionData) {
      return res.status(401).json({ success: false, message: 'Not authenticated' });
    }
    
    const contract = new ethers.Contract(contractAddress, contractABI, provider);
    const result = await contract.getPassengerRides(sessionData.address);
    
    res.json({ 
      success: true, 
      rides: result[0] || [],
      total: result[1] ? result[1].toString() : '0'
    });
    
  } catch (error) {
    console.error('Get rides error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get user's bookings
app.get('/api/bookings', async (req, res) => {
  try {
    const sessionData = userSessions.get(req.sessionID) || 
                       (req.session.user ? { address: req.session.user.address } : null);
    
    if (!sessionData) {
      return res.status(401).json({ success: false, message: 'Not authenticated' });
    }
    
    const contract = new ethers.Contract(contractAddress, contractABI, provider);
    const result = await contract.getPassengerBookedRides(sessionData.address);
    
    res.json({ 
      success: true, 
      bookings: result[0] || [],
      total: result[1] ? result[1].toString() : '0'
    });
    
  } catch (error) {
    console.error('Get bookings error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Check authentication status - UPDATED
app.get('/api/check-auth', (req, res) => {
  console.log('=== CHECK AUTH ===');
  console.log('Session ID:', req.sessionID);
  console.log('Session User:', req.session.user);
  console.log('UserSessions Map has:', req.sessionID, userSessions.has(req.sessionID));
  
  // Check multiple sources for authentication
  const sessionData = userSessions.get(req.sessionID);
  const sessionUser = req.session.user;
  
  if (sessionData && sessionData.address) {
    console.log('Authentication: SUCCESS via memory map');
    return res.json({ 
      success: true, 
      authenticated: true,
      user: {
        address: sessionData.address,
        username: sessionData.username || 'User'
      }
    });
  }
  
  if (sessionUser && sessionUser.address) {
    console.log('Authentication: SUCCESS via session store');
    return res.json({ 
      success: true, 
      authenticated: true,
      user: {
        address: sessionUser.address,
        username: sessionUser.username || 'User'
      }
    });
  }
  
  console.log('Authentication: FAILED');
  res.json({ success: true, authenticated: false });
});

// Logout - UPDATED
app.post('/api/logout', (req, res) => {
  console.log('Logout request - Session ID:', req.sessionID);
  
  userSessions.delete(req.sessionID);
  
  req.session.destroy((err) => {
    if (err) {
      console.error('Session destruction error:', err);
    }
    
    // Clear cookies
    res.clearCookie('connect.sid');
    res.clearCookie('userAddress');
    res.clearCookie('userLoggedIn');
    res.clearCookie('sessionId');
    
    res.json({ success: true, message: 'Logout successful' });
  });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`CORS enabled for: http://127.0.0.1:5500, http://localhost:3000, http://localhost:5500`);
});