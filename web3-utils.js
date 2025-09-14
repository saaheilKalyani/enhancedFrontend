// web3-utils.js - Web3 connection and contract interaction utilities

let provider = null;
let signer = null;
let contract = null;

// Contract ABI (simplified version - you should include the full ABI)
const contractABI = [
    // User functions
    "function RegisterUserAccount(string username, string phonenumber, string email)",
    "function loginPanel(address hashcode) view returns (string, uint)",
    "function getUserDetails(address hashcode) view returns (string, string, string)",
    
    // Ride functions
    "function AddRide(string headingfrom, string headingto, string ridingdate, string ridingtime, uint rideamount, uint nop, string vtype)",
    "function searchView(uint argRideKey) view returns (address, string, string, string, string, uint, uint, uint, string, bool, bool, bool)",
    "function searchByLocation(address phashcode, string headingfrom, string headingto) view returns (tuple[], uint)",
    "function getMyRides(address hashcode) view returns (tuple[], uint)",
    "function getPassengerRides(address hashcode) view returns (tuple[], uint)",
    "function activateRide(uint argRideKey)",
    "function cancelRide(uint argRideKey)",
    
    // Booking functions
    "function MapRideBooking(uint rideno, uint nop) payable",
    "function RideNOPStatus(uint rideno, uint nop) view returns (bool)",
    "function rideBookingStatusUpdate(uint rbid, uint action)",
    "function ridepaymentupdates(uint rbid)",
    "function withdrawRideEarnings(uint rideno)",
    
    // Booking list functions
    "function getPassengerBookedRides(address phashcode) view returns (tuple[], uint)",
    "function getDriverBookedRides(address dhashcode) view returns (tuple[], uint)",
    
    // Helper functions
    "function getTotalRides() view returns (uint)",
    "function getTotalBookings() view returns (uint)"
];

// Initialize Web3 connection
async function initWeb3(rpcUrl, contractAddress) {
    try {
        // Create provider
        provider = new ethers.providers.JsonRpcProvider(rpcUrl);
        
        // Create contract instance (read-only initially)
        contract = new ethers.Contract(contractAddress, contractABI, provider);
        
        return true;
    } catch (error) {
        console.error('Error initializing Web3:', error);
        throw error;
    }
}

// Set signer with private key
async function setSigner(privateKey) {
    try {
        if (!provider) {
            throw new Error('Provider not initialized. Connect to blockchain first.');
        }
        
        // Create wallet from private key
        signer = new ethers.Wallet(privateKey, provider);
        
        // Update contract with signer for write operations
        contract = contract.connect(signer);
        
        return true;
    } catch (error) {
        console.error('Error setting signer:', error);
        throw error;
    }
}

// Get current address
async function getCurrentAddress() {
    if (signer) {
        return await signer.getAddress();
    }
    throw new Error('No signer available');
}

// Check if user is registered
async function checkUserRegistration(address) {
    try {
        const result = await contract.loginPanel(address);
        return result[1] === 1; // Returns (username, status) where status=1 means registered
    } catch (error) {
        console.error('Error checking user registration:', error);
        return false;
    }
}

// Get user details
async function getUserDetails(address) {
    try {
        const details = await contract.getUserDetails(address);
        
        // Determine role based on some logic (you might need to implement this differently)
        // For now, we'll assume if they have published rides they're a driver
        const myRides = await contract.getMyRides(address);
        const role = myRides[1] > 0 ? 'driver' : 'passenger';
        
        return {
            username: details[0],
            phone: details[1],
            email: details[2],
            role: role
        };
    } catch (error) {
        console.error('Error getting user details:', error);
        throw error;
    }
}

// Register user
async function registerUser(username, phone, email) {
    try {
        const tx = await contract.RegisterUserAccount(username, phone, email);
        await tx.wait();
        return tx.hash;
    } catch (error) {
        console.error('Error registering user:', error);
        throw error;
    }
}

// Add a new ride
async function addRide(from, to, date, time, amount, seats, vehicleType) {
    try {
        const tx = await contract.AddRide(from, to, date, time, amount, seats, vehicleType);
        await tx.wait();
        return tx.hash;
    } catch (error) {
        console.error('Error adding ride:', error);
        throw error;
    }
}

// Search rides by location
async function searchRidesByLocation(from, to) {
    try {
        const address = await getCurrentAddress();
        const result = await contract.searchByLocation(address, from, to);
        return result[0]; // Returns the array of rides
    } catch (error) {
        console.error('Error searching rides:', error);
        throw error;
    }
}

// Get my rides (as driver)
async function getMyRides() {
    try {
        const address = await getCurrentAddress();
        const result = await contract.getMyRides(address);
        return result[0]; // Returns the array of rides
    } catch (error) {
        console.error('Error getting my rides:', error);
        throw error;
    }
}

// Get passenger rides (rides not published by current user)
async function getPassengerRides() {
    try {
        const address = await getCurrentAddress();
        const result = await contract.getPassengerRides(address);
        return result[0]; // Returns the array of rides
    } catch (error) {
        console.error('Error getting passenger rides:', error);
        throw error;
    }
}

// Book a ride
async function bookRide(rideId, seats) {
    try {
        // First check if seats are available
        const isAvailable = await contract.RideNOPStatus(rideId, seats);
        if (!isAvailable) {
            throw new Error('Not enough seats available');
        }
        
        // Get ride details to calculate cost
        const rideDetails = await contract.searchView(rideId);
        const cost = ethers.BigNumber.from(rideDetails[5]).mul(seats);
        
        // Book the ride
        const tx = await contract.MapRideBooking(rideId, seats, { value: cost });
        await tx.wait();
        return tx.hash;
    } catch (error) {
        console.error('Error booking ride:', error);
        throw error;
    }
}

// Get passenger bookings
async function getPassengerBookings() {
    try {
        const address = await getCurrentAddress();
        const result = await contract.getPassengerBookedRides(address);
        return result[0]; // Returns the array of bookings with ride details
    } catch (error) {
        console.error('Error getting passenger bookings:', error);
        throw error;
    }
}

// Get driver bookings
async function getDriverBookings() {
    try {
        const address = await getCurrentAddress();
        const result = await contract.getDriverBookedRides(address);
        return result[0]; // Returns the array of bookings
    } catch (error) {
        console.error('Error getting driver bookings:', error);
        throw error;
    }
}

// Update booking status (driver only)
async function updateBookingStatus(bookingId, status) {
    try {
        // status: 1 = accept, 0 = reject
        const tx = await contract.rideBookingStatusUpdate(bookingId, status);
        await tx.wait();
        return tx.hash;
    } catch (error) {
        console.error('Error updating booking status:', error);
        throw error;
    }
}

// Mark payment as processed (driver only)
async function markPaymentProcessed(bookingId) {
    try {
        const tx = await contract.ridepaymentupdates(bookingId);
        await tx.wait();
        return tx.hash;
    } catch (error) {
        console.error('Error marking payment as processed:', error);
        throw error;
    }
}

// Activate a ride (driver only)
async function activateRide(rideId) {
    try {
        const tx = await contract.activateRide(rideId);
        await tx.wait();
        return tx.hash;
    } catch (error) {
        console.error('Error activating ride:', error);
        throw error;
    }
}

// Cancel a ride (driver only)
async function cancelRide(rideId) {
    try {
        const tx = await contract.cancelRide(rideId);
        await tx.wait();
        return tx.hash;
    } catch (error) {
        console.error('Error canceling ride:', error);
        throw error;
    }
}

// Withdraw earnings for a ride (driver only)
async function withdrawEarnings(rideId) {
    try {
        const tx = await contract.withdrawRideEarnings(rideId);
        await tx.wait();
        return tx.hash;
    } catch (error) {
        console.error('Error withdrawing earnings:', error);
        throw error;
    }
}