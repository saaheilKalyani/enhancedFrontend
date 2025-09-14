// auth.js - Authentication helper functions

// Check if user is authenticated
function isAuthenticated() {
    return getCookie('userAddress') !== null;
}

// Check if user is a driver
function isDriver() {
    return getCookie('userRole') === 'driver';
}

// Check if user is a passenger
function isPassenger() {
    return getCookie('userRole') === 'passenger';
}

// Get current user address
function getCurrentUserAddress() {
    return getCookie('userAddress');
}

// Require authentication for a page
function requireAuth() {
    if (!isAuthenticated()) {
        window.location.href = 'index.html';
        return false;
    }
    return true;
}

// Require driver role for a page
function requireDriver() {
    if (!requireAuth()) return false;
    
    if (!isDriver()) {
        alert('This page is for drivers only.');
        window.location.href = 'dashboard.html';
        return false;
    }
    return true;
}

// Require passenger role for a page
function requirePassenger() {
    if (!requireAuth()) return false;
    
    if (!isPassenger()) {
        alert('This page is for passengers only.');
        window.location.href = 'dashboard.html';
        return false;
    }
    return true;
}

// Initialize authentication on page load
function initAuth() {
    if (typeof requireAuth === 'function' && !window.location.pathname.endsWith('index.html') && 
        !window.location.pathname.endsWith('register.html') && window.location.pathname !== '/') {
        requireAuth();
    }
}

// Run initAuth when DOM is loaded
document.addEventListener('DOMContentLoaded', initAuth);