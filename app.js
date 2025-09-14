// app.js - Frontend application logic using backend API

const API_BASE = 'http://localhost:3001/api';

// Utility functions
function showStatus(message, type, elementId = 'statusMessage') {
    const element = document.getElementById(elementId) || createStatusElement(elementId);
    element.textContent = message;
    element.className = `status-message status-${type}`;
    
    if (type === 'success') {
        setTimeout(() => {
            element.textContent = '';
            element.className = 'status-message';
        }, 3000);
    }
}

function createStatusElement(id) {
    const element = document.createElement('div');
    element.id = id;
    document.querySelector('main').appendChild(element);
    return element;
}

// Cookie functions
function setCookie(name, value, days = 7) {
    const expires = new Date();
    expires.setTime(expires.getTime() + days * 24 * 60 * 60 * 1000);
    document.cookie = `${name}=${value};expires=${expires.toUTCString()};path=/`;
}

function getCookie(name) {
    const cookieName = `${name}=`;
    const cookies = document.cookie.split(';');
    
    for (let i = 0; i < cookies.length; i++) {
        let cookie = cookies[i].trim();
        if (cookie.indexOf(cookieName) === 0) {
            return cookie.substring(cookieName.length, cookie.length);
        }
    }
    
    return null;
}

function deleteCookie(name) {
    document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/`;
}

async function checkAuth() {
    try {
        console.log('Checking authentication...');
        
        const response = await apiCall('/check-auth');
        console.log('Server auth response:', response);
        
        if (response.authenticated) {
            return { 
                authenticated: true, 
                user: response.user 
            };
        }
        
        // If server says not authenticated, clear cookies and return false
        deleteCookie('userAddress');
        deleteCookie('userLoggedIn');
        deleteCookie('userPrivateKey');
        
        return { authenticated: false };
        
    } catch (error) {
        console.error('Auth check failed:', error);
        return { authenticated: false };
    }
}

async function apiCall(endpoint, options = {}) {
  try {
    console.log(`API Call: ${endpoint}`);
    
    const response = await fetch(`${API_BASE}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      credentials: 'include',
      ...options
    });
    
    console.log(`API Response Status: ${response.status}`);
    
    if (!response.ok) {
      if (response.status === 401) {
        throw new Error('Authentication failed. Please login again.');
      } else if (response.status === 500) {
        throw new Error('Server error. Please try again later.');
      } else {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
    }
    
    const data = await response.json();
    console.log('API Response Data:', data);
    
    if (!data.success && data.success !== undefined) {
      throw new Error(data.message || 'API request failed');
    }
    
    return data;
  } catch (error) {
    console.error('API call error:', error);
    
    if (error.message.includes('Failed to fetch')) {
      throw new Error('Cannot connect to the server. Please check your connection and try again.');
    } else if (error.message.includes('JSON')) {
      throw new Error('Invalid response from server. Please try again.');
    } else {
      throw error;
    }
  }
}



// Connect to blockchain
async function connectBlockchain() {
    try {
        showStatus('Connecting to blockchain...', 'info', 'connectionStatus');
        
        const response = await apiCall('/connect', {
            method: 'POST'
        });
        
        showStatus(response.message, 'success', 'connectionStatus');
        return true;
    } catch (error) {
        showStatus(error.message, 'error', 'connectionStatus');
        return false;
    }
}

// Login user
async function loginUser(privateKey) {
    try {
        showStatus('Logging in...', 'info', 'loginResult');
        
        console.log('Calling login API...');
        const response = await apiCall('/login', {
            method: 'POST',
            body: JSON.stringify({ privateKey })
        });
        
        console.log('Login API response:', response);
        
        if (!response.success) {
            throw new Error(response.message || 'Login failed');
        }
        
        // Check if user data exists in response
        if (!response.user) {
            console.error('No user data in response:', response);
            throw new Error('Invalid login response - no user data');
        }
        
        showStatus(response.message, 'success', 'loginResult');
        
        // Store user data in localStorage
        localStorage.setItem('user', JSON.stringify(response.user));
        console.log('User data stored in localStorage:', response.user);
        
        // Set cookies as backup
        setCookie('userAddress', response.user.address);
        setCookie('userLoggedIn', 'true');
        
        console.log('Login successful, redirecting to dashboard...');
        
        // Redirect to dashboard after successful login
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1000);
        
        return response.user;
        
    } catch (error) {
        console.error('Login error:', error);
        showStatus(error.message, 'error', 'loginResult');
        throw error;
    }
}

// Register user
async function registerUser(privateKey, username, phone, email) {
    try {
        showStatus('Registering...', 'info');
        
        const response = await apiCall('/register', {
            method: 'POST',
            body: JSON.stringify({ privateKey, username, phone, email })
        });
        
        showStatus(response.message, 'success');
        
        // Store user data in localStorage for easy access
        localStorage.setItem('user', JSON.stringify(response.user));
        
        // Set cookies as a backup
        setCookie('userAddress', response.user.address);
        setCookie('userLoggedIn', 'true');
        
        // Redirect to dashboard after successful registration
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1000);
        
        return response;
    } catch (error) {
        showStatus(error.message, 'error');
        throw error;
    }
}

// Logout user
async function logout() {
    try {
        await apiCall('/logout', {
            method: 'POST'
        });
        
        // Clear localStorage
        localStorage.removeItem('user');
        
        // Clear cookies
        deleteCookie('userAddress');
        deleteCookie('userLoggedIn');
        
        // Redirect to login page
        window.location.href = 'index.html';
    } catch (error) {
        console.error('Logout failed:', error);
    }
}

// Initialize the application
async function initApp() {
    console.log('Initializing app...');
    
    try {
        // Check if user is already authenticated
        const authStatus = await checkAuth();
        console.log('Auth status:', authStatus);
        
        if (authStatus.authenticated) {
            // User is authenticated, redirect to dashboard if on login page
            if (window.location.pathname.endsWith('index.html') || window.location.pathname === '/') {
                console.log('User authenticated, redirecting to dashboard');
                window.location.href = 'dashboard.html';
                return;
            }
            
            // Update UI with user info
            if (authStatus.user) {
                updateUserUI(authStatus.user);
            }
        } else {
            // If not on login/register page, redirect to login
            const currentPage = window.location.pathname;
            if (!currentPage.endsWith('index.html') && 
                !currentPage.endsWith('register.html') &&
                currentPage !== '/') {
                console.log('User not authenticated, redirecting to login');
                window.location.href = 'index.html';
                return;
            }
        }
        
        // Set up event listeners based on current page
        setupPageEventListeners();
        
    } catch (error) {
        console.error('App initialization error:', error);
        // On error, redirect to login if not already there
        const currentPage = window.location.pathname;
        if (!currentPage.endsWith('index.html') && 
            !currentPage.endsWith('register.html') &&
            currentPage !== '/') {
            window.location.href = 'index.html';
        }
    }
}

// Update UI with user information
function updateUserUI(user) {
    const userElements = document.querySelectorAll('.user-info');
    
    userElements.forEach(element => {
        if (element.id === 'userAddress') {
            element.textContent = shortenAddress(user.address);
        } else if (element.id === 'userName') {
            element.textContent = user.username;
        }
    });
}

// Utility function to shorten address for display
function shortenAddress(address) {
    if (!address) return '';
    return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
}

// Set up event listeners for the current page
function setupPageEventListeners() {
    const path = window.location.pathname;
    
    if (path.endsWith('index.html') || path === '/') {
        setupLoginPage();
    } else if (path.endsWith('register.html')) {
        setupRegisterPage();
    } else if (path.endsWith('dashboard.html')) {
        setupDashboardPage();
    } else if (path.endsWith('publish-ride.html')) {
        setupPublishRidePage();
    } else if (path.endsWith('available-rides.html')) {
        setupAvailableRidesPage();
    } else if (path.endsWith('bookings.html')) {
        setupBookingsPage();
    }
}

// Setup login page event listeners
function setupLoginPage() {
    const connectBtn = document.getElementById('connectBtn');
    const loginBtn = document.getElementById('loginBtn');
    
    if (connectBtn) {
        connectBtn.addEventListener('click', connectBlockchain);
    }
    
    if (loginBtn) {
        loginBtn.addEventListener('click', async () => {
            const privateKey = document.getElementById('privateKey').value;
            
            if (!privateKey) {
                showStatus('Please enter your private key', 'error', 'loginResult');
                return;
            }
            
            try {
                console.log('Starting login process...');
                await loginUser(privateKey);
                console.log('Login process completed');
            } catch (error) {
                console.error('Login process failed:', error);
                // Error already shown in loginUser function
            }
        });
    }
}

// Setup register page event listeners
function setupRegisterPage() {
    const registerForm = document.getElementById('registerForm');
    
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const privateKey = document.getElementById('privateKey').value;
            const username = document.getElementById('username').value;
            const phone = document.getElementById('phone').value;
            const email = document.getElementById('email').value;
            
            if (!privateKey || !username) {
                showStatus('Private key and username are required', 'error');
                return;
            }
            
            try {
                await registerUser(privateKey, username, phone, email);
            } catch (error) {
                console.error('Registration failed:', error);
            }
        });
    }
}

// Setup dashboard page event listeners
function setupDashboardPage() {
    const logoutBtn = document.getElementById('logoutBtn');
    const publishRideBtn = document.getElementById('publishRideBtn');
    const findRidesBtn = document.getElementById('findRidesBtn');
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
    
    if (publishRideBtn) {
        publishRideBtn.addEventListener('click', () => {
            window.location.href = 'publish-ride.html';
        });
    }
    
    if (findRidesBtn) {
        findRidesBtn.addEventListener('click', () => {
            window.location.href = 'available-rides.html';
        });
    }
    
    // Load user data
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    if (user.address) {
        updateUserUI(user);
    }
}

// Setup publish ride page event listeners
function setupPublishRidePage() {
  const logoutBtn = document.getElementById('logoutBtn');
  const publishRideForm = document.getElementById('publishRideForm');
  
  if (logoutBtn) {
    logoutBtn.addEventListener('click', logout);
  }
  
  if (publishRideForm) {
    publishRideForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const from = document.getElementById('from').value;
      const to = document.getElementById('to').value;
      const date = document.getElementById('date').value;
      const time = document.getElementById('time').value;
      const price = document.getElementById('price').value;
      const seats = document.getElementById('seats').value;
      const vehicleType = document.getElementById('vehicleType').value;
      
      // Validate inputs
      if (!from || !to || !date || !time || !price || !seats || !vehicleType) {
        showStatus('Please fill in all fields', 'error');
        return;
      }
      
      try {
        // Convert price to wei (assuming price is in ETH)
        const priceWei = ethers.utils.parseEther(price).toString();
        
        showStatus('Publishing ride...', 'info');
        
        const response = await apiCall('/rides', {
          method: 'POST',
          body: JSON.stringify({
            from, to, date, time, 
            price: priceWei, 
            seats, vehicleType
          })
        });
        
        showStatus(`Ride published successfully! Transaction: ${response.txHash}`, 'success');
        
        // Reset form
        document.getElementById('publishRideForm').reset();
        
        // Redirect to dashboard after a delay
        setTimeout(() => {
          window.location.href = 'dashboard.html';
        }, 3000);
      } catch (error) {
        console.error('Publish ride error:', error);
        showStatus(`Error: ${error.message}`, 'error');
      }
    });
  }
}

async function debugAuth() {
  try {
    console.log('Checking authentication status...');
    
    // Check if we have cookies
    const userLoggedIn = getCookie('userLoggedIn');
    const userAddress = getCookie('userAddress');
    console.log('Cookies - userLoggedIn:', userLoggedIn, 'userAddress:', userAddress);
    
    // Check if we have localStorage
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    console.log('LocalStorage user:', user);
    
    // Check with server
    const authStatus = await checkAuth();
    console.log('Server auth status:', authStatus);
    
    return authStatus;
  } catch (error) {
    console.error('Debug auth error:', error);
    return { authenticated: false };
  }
}

// Call this function when the publish ride page loads
if (window.location.pathname.endsWith('publish-ride.html')) {
  document.addEventListener('DOMContentLoaded', async () => {
    const authStatus = await debugAuth();
    
    if (!authStatus.authenticated) {
      showStatus('You need to be logged in to publish a ride. Redirecting to login...', 'error');
      setTimeout(() => {
        window.location.href = 'index.html';
      }, 2000);
    }
  });
}

// Setup available rides page event listeners
function setupAvailableRidesPage() {
    const logoutBtn = document.getElementById('logoutBtn');
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
    
    // Load available rides
    loadAvailableRides();
}

// Setup bookings page event listeners
function setupBookingsPage() {
    const logoutBtn = document.getElementById('logoutBtn');
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
    
    // Load user bookings
    loadUserBookings();
}

// Load available rides
async function loadAvailableRides() {
    try {
        showStatus('Loading available rides...', 'info');
        
        const response = await apiCall('/rides');
        
        if (!response.rides || response.rides.length === 0) {
            showStatus('No available rides found.', 'info');
            return;
        }
        
        console.log('Available rides:', response.rides);
        showStatus(`Found ${response.rides.length} available rides`, 'success');
        
        // You can add UI update logic here to display rides in a table
        
    } catch (error) {
        console.error('Failed to load available rides:', error);
        showStatus('Failed to load rides: ' + error.message, 'error');
    }
}

// Load user bookings
async function loadUserBookings() {
    try {
        showStatus('Loading your bookings...', 'info');
        
        const response = await apiCall('/bookings');
        
        if (!response.bookings || response.bookings.length === 0) {
            showStatus('You have no bookings yet.', 'info');
            return;
        }
        
        console.log('User bookings:', response.bookings);
        showStatus(`Found ${response.bookings.length} bookings`, 'success');
        
        // You can add UI update logic here to display bookings in a table
        
    } catch (error) {
        console.error('Failed to load user bookings:', error);
        showStatus('Failed to load bookings: ' + error.message, 'error');
    }
}

// Initialize the application when the DOM is loaded
document.addEventListener('DOMContentLoaded', initApp);