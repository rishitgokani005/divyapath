// const app = angular.module('crowdApp', []);

// // ─── FIX #1 & #2: Interceptor uses $q.defer() so AngularJS digest runs correctly ───
// app.config(['$httpProvider', function ($httpProvider) {
//     $httpProvider.interceptors.push(['$q', function ($q) {
//         return {
//             request: function (config) {
//                 const url = config.url || '';
//                 if (url.indexOf('/api/') !== -1 && url.indexOf('public-config') === -1) {
//                     const user = typeof firebase !== 'undefined' && firebase.auth ? firebase.auth().currentUser : null;
//                     if (user) {
//                         var deferred = $q.defer();
//                         user.getIdToken(false).then(function (token) {
//                             config.headers = config.headers || {};
//                             config.headers.Authorization = 'Bearer ' + token;
//                             deferred.resolve(config);
//                         }).catch(function () { deferred.resolve(config); });
//                         return deferred.promise;
//                     }
//                 }
//                 return config;
//             }
//         };
//     }]);
// }]);
// function chartColors() {
//     const g = (n, d) => (getComputedStyle(document.documentElement).getPropertyValue(n).trim() || d);
//     return {
//         tick: g('--chart-tick', '#8b949e'), grid: g('--chart-grid', 'rgba(255,255,255,0.06)'),
//         legend: g('--chart-legend', '#e6edf3'), bar: g('--chart-bar', 'rgba(201,162,39,0.55)'),
//         barBorder: g('--chart-bar-border', '#c9a227'), line: g('--chart-line', '#3ea8a8'),
//         lineFill: g('--chart-line-fill', 'rgba(62,168,168,0.2)')
//     };
// }
// // QR Code Directive (theme-aware)
// app.directive('qrcode', function () {
//     return {
//         restrict: 'A',
//         link: function (scope, element, attrs) {
//             attrs.$observe('qrcode', function (value) {
//                 if (!value) return;
//                 element.empty();
//                 new QRCode(element[0], {
//                     text: value, width: 150, height: 150,
//                     colorDark: getComputedStyle(document.documentElement).getPropertyValue('--qr-dark').trim() || '#1a1510',
//                     colorLight: getComputedStyle(document.documentElement).getPropertyValue('--qr-light').trim() || '#fffef8',
//                     correctLevel: QRCode.CorrectLevel.H
//                 });
//             });
//         }
//     };
// });

// app.controller('MainCtrl', ['$scope', '$http', '$timeout', '$interval', function ($scope, $http, $timeout, $interval) {
//     const API_BASE = (window.location.origin || '') + '/api';

//     let fbAppInit = false;

//     // ─── FIX #4: authReady prevents flash of login page on refresh ───
//     $scope.authReady = false;

//     function initFirebaseFromConfig(firebaseConfig) {
//         if (!firebaseConfig || !firebaseConfig.apiKey) return;
//         try {
//             if (!firebase.apps || firebase.apps.length === 0) {
//                 firebase.initializeApp(firebaseConfig);
//             }
//             fbAppInit = true;
//             firebase.auth().onAuthStateChanged(function (user) {
//                 $timeout(function () {
//                     // Always mark auth as resolved so the loading screen disappears
//                     $scope.authReady = true;
//                 });
//                 if (!user) {
//                     $timeout(function () {
//                         $scope.isLoggedIn = false;
//                     });
//                     return;
//                 }
//                 if ($scope._skipAuthProfileFetch) {
//                     return;
//                 }
//                 if (user && !$scope.isLoggedIn) {
//                     _fetchProfileFromDB(user);
//                 }
//             });
//         } catch (e) {
//             console.error('Firebase Init Error:', e);
//             $timeout(function () { $scope.authReady = true; });
//         }
//     }

//     $http.get(API_BASE + '/public-config').then(function (res) {
//         const cfg = res.data && res.data.firebase;
//         initFirebaseFromConfig(cfg);
//     }).catch(function () {
//         $timeout(function () { $scope.authReady = true; });
//         showToast('Could not load app configuration. Check server and .env.', 'error');
//     });

//     $scope.isLoggedIn = false;
//     $scope.authMode = 'login';
//     $scope.authForm = { email: '', password: '', name: '', mobile: '', aadhaar: '' };
//     $scope.firebaseUser = null;
//     $scope.systemUsers = [];
//     $scope.adminStats = null;

//     $scope.switchAuthMode = function (mode) {
//         $scope.authMode = mode;
//         $scope.authForm = { email: '', password: '', name: '', mobile: '', aadhaar: '' };
//     };

//     // ─── FIX #1 (cont): loginUser now guards against double onAuthStateChanged fetch ───
//     $scope.loginUser = function () {
//         if (!fbAppInit) {
//             return showToast('Sign-in is not ready. Ensure Firebase client keys are set in server .env.', 'error');
//         }
//         if (!$scope.authForm.email || !$scope.authForm.password) {
//             return showToast('Enter email and password.', 'warning');
//         }
//         $scope._skipAuthProfileFetch = true;
//         firebase.auth().signInWithEmailAndPassword($scope.authForm.email, $scope.authForm.password)
//             .then(function (userCredential) {
//                 $scope._skipAuthProfileFetch = false;
//                 _fetchProfileFromDB(userCredential.user);
//             })
//             .catch(function (error) {
//                 $scope._skipAuthProfileFetch = false;
//                 let msg = error.message;
//                 if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
//                     msg = 'Invalid email or password. Please try again.';
//                 }
//                 showToast(msg, 'error');
//             });
//     };

//     // ─── FIX #3: registerUser — password strength, mobile 10 digits, aadhaar 12 digits ───
//     $scope.registerUser = function () {
//         if (!fbAppInit) {
//             return showToast('Registration is not ready. Ensure Firebase client keys are set in server .env.', 'error');
//         }
//         if (!$scope.authForm.email || !$scope.authForm.password || !$scope.authForm.name || !$scope.authForm.mobile || !$scope.authForm.aadhaar) {
//             return showToast('All fields are mandatory.', 'warning');
//         }

//         // Mobile: exactly 10 digits
//         const mobileClean = $scope.authForm.mobile.replace(/\s+/g, '');
//         if (!/^\d{10}$/.test(mobileClean)) {
//             return showToast('Mobile number must be exactly 10 digits.', 'warning');
//         }

//         // Aadhaar: exactly 12 digits
//         if (!/^\d{12}$/.test($scope.authForm.aadhaar)) {
//             return showToast('Aadhaar number must be exactly 12 digits.', 'warning');
//         }

//         // Password strength checks
//         const pwd = $scope.authForm.password;
//         if (pwd.length < 8) {
//             return showToast('Password must be at least 8 characters.', 'warning');
//         }
//         if (!/[0-9]/.test(pwd)) {
//             return showToast('Password must contain at least one number.', 'warning');
//         }
//         if (!/[!@#$%^&*()_+\-=\[\]{};\':"\\|,.<>\/?]/.test(pwd)) {
//             return showToast('Password must contain at least one special character (!@#$%^&* etc.).', 'warning');
//         }
//         if (!/[A-Z]/.test(pwd)) {
//             return showToast('Password must contain at least one uppercase letter.', 'warning');
//         }

//         $scope._skipAuthProfileFetch = true;
//         firebase.auth().createUserWithEmailAndPassword($scope.authForm.email, $scope.authForm.password)
//             .then(function (userCredential) {
//                 showToast('Account created. Syncing profile…', 'info');
//                 const profilePayload = {
//                     uid: userCredential.user.uid,
//                     email: $scope.authForm.email,
//                     name: $scope.authForm.name,
//                     mobile: mobileClean,
//                     aadhaar: $scope.authForm.aadhaar
//                 };
//                 $http.post(API_BASE + '/users', profilePayload).then(function (res) {
//                     $scope._skipAuthProfileFetch = false;
//                     showToast('Profile saved. Welcome.', 'success');
//                     _handleSuccessfulLogin(res.data);
//                 }).catch(function (e) {
//                     $scope._skipAuthProfileFetch = false;
//                     const msg = (e.data && e.data.error) ? e.data.error : (e.statusText || 'Sync failed');
//                     showToast('Sync error: ' + msg, 'error');
//                     firebase.auth().signOut();
//                 });
//             })
//             .catch(function (error) {
//                 $scope._skipAuthProfileFetch = false;
//                 let msg = error.message;
//                 if (error.code === 'auth/email-already-in-use') {
//                     msg = 'This email is already registered. Please sign in or use forgot password.';
//                 }
//                 showToast(msg, 'error');
//             });
//     };

//     // ─── FIX #2 (cont): Google Sign-in — only create profile on 404, not all errors ───
//     $scope.googleSignIn = function () {
//         if (!fbAppInit) {
//             return showToast('Google sign-in is not ready.', 'error');
//         }
//         const provider = new firebase.auth.GoogleAuthProvider();
//         $scope._skipAuthProfileFetch = true;
//         firebase.auth().signInWithPopup(provider)
//             .then(function (result) {
//                 return $http.get(API_BASE + '/users/' + result.user.uid)
//                     .then(function (res) {
//                         $scope._skipAuthProfileFetch = false;
//                         _handleSuccessfulLogin(res.data);
//                     })
//                     .catch(function (err) {
//                         // Only create a new profile if user genuinely doesn't exist (404)
//                         if (err.status !== 404) {
//                             $scope._skipAuthProfileFetch = false;
//                             showToast('Sign-in error. Please try again.', 'error');
//                             firebase.auth().signOut();
//                             return;
//                         }
//                         const profilePayload = {
//                             uid: result.user.uid,
//                             email: result.user.email,
//                             name: result.user.displayName || 'Devotee',
//                             mobile: '',
//                             aadhaar: ''
//                         };
//                         $http.post(API_BASE + '/users', profilePayload).then(function (res) {
//                             $scope._skipAuthProfileFetch = false;
//                             _handleSuccessfulLogin(res.data);
//                         }).catch(function (e) {
//                             $scope._skipAuthProfileFetch = false;
//                             const msg = (e.data && e.data.error) ? e.data.error : 'Could not create profile';
//                             showToast(msg, 'error');
//                             firebase.auth().signOut();
//                         });
//                     });
//             })
//             .catch(function (error) {
//                 $scope._skipAuthProfileFetch = false;
//                 if (error.code !== 'auth/popup-closed-by-user') {
//                     showToast(error.message, 'error');
//                 }
//             });
//     };

//     // ─── NEW: Forgot Password ───
//     $scope.forgotPassword = function () {
//         const email = ($scope.authForm.email || '').trim();
//         if (!email) {
//             return showToast('Enter your registered email address first.', 'warning');
//         }
//         if (!fbAppInit) {
//             return showToast('App not ready. Please wait a moment.', 'error');
//         }
//         firebase.auth().sendPasswordResetEmail(email)
//             .then(function () {
//                 showToast('Password reset email sent to ' + email + '. Check your inbox.', 'success');
//                 $scope.authMode = 'login';
//             })
//             .catch(function (error) {
//                 let msg = error.message;
//                 if (error.code === 'auth/user-not-found') {
//                     msg = 'No account found with this email address.';
//                 } else if (error.code === 'auth/invalid-email') {
//                     msg = 'Please enter a valid email address.';
//                 }
//                 showToast(msg, 'error');
//             });
//     };

//     // ─── FIX #4 (cont): _fetchProfileFromDB — differentiate 404 vs other errors ───
//     function _fetchProfileFromDB(fbUser) {
//         $http.get(API_BASE + '/users/' + fbUser.uid).then(function (res) {
//             _handleSuccessfulLogin(res.data);
//         }).catch(function (err) {
//             if (err.status === 404) {
//                 showToast('Profile not found. Please complete registration.', 'error');
//             } else {
//                 showToast('Could not load profile. Please try signing in again.', 'error');
//             }
//             firebase.auth().signOut();
//         });
//     }

//     function _handleSuccessfulLogin(dbUserObj) {
//         $timeout(function () {
//             $scope.isLoggedIn = true;
//             $scope.firebaseUser = dbUserObj;
//             $scope.editProfileData = { aadhaar: dbUserObj.aadhaar || '' };
//             showToast('Welcome, ' + (dbUserObj.name || 'devotee') + '. 🙏', 'success');
//             $scope.ticketForm.members = [{ name: dbUserObj.name || '', aadhaar: dbUserObj.aadhaar || '' }];
//             $scope.loadDataForTab('dashboard');
//         });
//     }

//     $scope.logoutUser = function () {
//         if (fbAppInit) {
//             firebase.auth().signOut().then(function () {
//                 _completeLogout();
//             }).catch(function (e) { showToast(e.message, 'error'); });
//         } else {
//             _completeLogout();
//         }
//     };

//     function _completeLogout() {
//         $timeout(function () {
//             $scope.isLoggedIn = false;
//             $scope.authMode = 'login';
//             $scope.authForm = { email: '', password: '', name: '', mobile: '', aadhaar: '' };
//             $scope.firebaseUser = null;
//             $scope.selectedCity = null;
//             $scope.showProfileMenu = false;
//             $scope.adminStats = null;
//             showToast('You have been signed out.', 'info');
//         });
//     }

//     // Theme (light / dark)
//     function applyTheme(theme) {
//         document.documentElement.setAttribute('data-theme', theme);
//         try { localStorage.setItem('divyapath-theme', theme); } catch (e) {}
//         $scope.theme = theme;
//         $timeout(function () {
//             if ($scope.selectedCity) {
//                 $scope.viewCityForecast($scope.selectedCity);
//             }
//             if ($scope.currentTab === 'map') {
//                 $scope.loadMap();
//             }
//         }, 0);
//     }
//     try {
//         const saved = localStorage.getItem('divyapath-theme');
//         applyTheme(saved === 'light' ? 'light' : 'dark');
//     } catch (e) {
//         applyTheme('dark');
//     }
//     $scope.toggleTheme = function () {
//         applyTheme($scope.theme === 'light' ? 'dark' : 'light');
//     };

//     $scope.currentTab = 'dashboard';
//     $scope.selectedCity = null;
//     $scope.searchQuery = '';
//     $scope.mobileMenuOpen = false;

//     $scope.predictions = [];
//     $scope.ticketForm = { members: [{ name: '', aadhaar: '' }], temple: 'Somnath' };
//     $scope.myTickets = [];
//     $scope.parkingForm = { city: 'Somnath', vehicleNumber: '', vehicleType: '4-Wheeler' };
//     $scope.myParkings = [];
//     $scope.alerts = [];
//     $scope.bookingWaitTime = 45;

//     $scope.showNotifs = false;
//     $scope.showProfileMenu = false;
//     $scope.notifications = [
//         { text: 'Somnath parking area is busy — plan extra time.', type: 'traffic' },
//         { text: 'High gathering reported near Dwarka main corridor.', type: 'high' },
//         { text: 'Check your E-Pass validity before travel.', type: 'timer' },
//         { text: 'Temple operations are running normally.', type: 'low' }
//     ];

//     $scope.toggleNotifications = function (e) {
//         if (e) e.stopPropagation();
//         $scope.showNotifs = !$scope.showNotifs;
//         $scope.showProfileMenu = false;
//     };

//     $scope.deleteNotification = function (index) {
//         $scope.notifications.splice(index, 1);
//     };

//     $scope.toggleProfile = function (e) {
//         if (e) e.stopPropagation();
//         $scope.showProfileMenu = !$scope.showProfileMenu;
//         $scope.showNotifs = false;
//         if ($scope.showProfileMenu && $scope.firebaseUser) {
//             $scope.editProfileData.aadhaar = $scope.firebaseUser.aadhaar || '';
//             $scope.editingProfile = false;
//         }
//     };

//     $scope.editingProfile = false;
//     $scope.editProfileData = { aadhaar: '' };
//     $scope.saveProfile = function () {
//         if (!/^\d{12}$/.test($scope.editProfileData.aadhaar)) {
//             return showToast('Aadhaar must be exactly 12 digits.', 'warning');
//         }
//         const payload = angular.extend({}, $scope.firebaseUser, { aadhaar: $scope.editProfileData.aadhaar });
//         $http.post(API_BASE + '/users', payload).then(function (res) {
//             $scope.firebaseUser = res.data;
//             $scope.editingProfile = false;
//             showToast('Profile updated.', 'success');
//         }).catch(function () { showToast('Could not update profile.', 'error'); });
//     };

//     $scope.closeDropdowns = function () {
//         $scope.showNotifs = false;
//         $scope.showProfileMenu = false;
//         if (window.innerWidth <= 768) {
//             $scope.mobileMenuOpen = false;
//         }
//     };

//     $scope.setTab = function (tab) {
//         $scope.currentTab = tab;
//         $scope.selectedCity = null;
//         $scope.mobileMenuOpen = false;
//         $scope.showProfileMenu = false;
//         $scope.showNotifs = false;
//         $scope.loadDataForTab(tab);
//         if (tab === 'map') {
//             $timeout(function () {
//                 if (leafletMap) leafletMap.invalidateSize();
//             }, 300);
//         }
//         if (tab === 'queue') {
//             $scope.calculateWaitTime();
//         }
//     };

//     function showToast(message, type) {
//         type = type || 'info';
//         const container = document.getElementById('toast-container');
//         if (!container) return;
//         const toast = document.createElement('div');
//         toast.className = 'toast ' + type;
//         const icon = type === 'success' ? 'fa-circle-check' : (type === 'error' ? 'fa-circle-exclamation' : (type === 'warning' ? 'fa-triangle-exclamation' : 'fa-info-circle'));
//         toast.innerHTML = '<i class="fa-solid ' + icon + '"></i> <span style="flex:1;">' + message + '</span>';
//         container.appendChild(toast);
//         setTimeout(function () { toast.remove(); }, 4500);
//     }

//     $scope.loadPredictions = function () {
//         $http.get(API_BASE + '/predictions').then(function (res) {
//             $scope.predictions = res.data;
//         });
//     };

//     let monthlyChartInstance = null;
//     let peakHoursChartInstance = null;
//     $scope.selectedCityStats = { today: 0, month: 0, year: 0 };
//     $scope.selectedCityData = {};

//     const cityExtraData = {
//         'Somnath': {
//             description: 'Somnath is a revered pilgrimage on the Gujarat coast, home to the first among the twelve Jyotirlingas. The shore temple draws millions for darshan and peace.',
//             photos: [
//                 'https://images.unsplash.com/photo-1625505826533-5c80aca7d157?w=800&q=80',
//                 'https://images.unsplash.com/photo-1590494056252-9214d02bce04?w=800&q=80',
//                 'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?w=800&q=80'
//             ],
//             nearby: [
//                 { name: 'Triveni Sangam', desc: 'Holy confluence of Hiran, Kapila, and Saraswati.', photo: 'https://images.unsplash.com/photo-1622353139891-62a2202b8b95?w=600&q=80' },
//                 { name: 'Bhalka Tirth', desc: 'Sacred place linked to Lord Krishna\'s lilas.', photo: 'https://images.unsplash.com/photo-1601366533287-5ee2cb6ef139?w=600&q=80' }
//             ]
//         },
//         'Dwarka': {
//             description: 'Dwarka is among the Char Dham and is cherished as Krishna\'s kingdom. The Jagat Mandir and the sea evoke deep devotion.',
//             photos: [
//                 'https://images.unsplash.com/photo-1580237751717-3d9cd1031317?w=800&q=80',
//                 'https://images.unsplash.com/photo-1594833246738-92261642d99d?w=800&q=80',
//                 'https://images.unsplash.com/photo-1610017122822-e3a4e9b7a3ae?w=800&q=80'
//             ],
//             nearby: [
//                 { name: 'Bet Dwarka', desc: 'Island associated with Krishna\'s residence.', photo: 'https://images.unsplash.com/photo-1543339091-a1e4f3a743ef?w=600&q=80' },
//                 { name: 'Nageshwar Jyotirlinga', desc: 'One of the twelve Jyotirlingas.', photo: 'https://images.unsplash.com/photo-1600100412891-9492429f6de3?w=600&q=80' }
//             ]
//         },
//         'Ambaji': {
//             description: 'Ambaji in the Arasur hills is a major Shakti Peeth. Devotees seek Mata Amba\'s blessings in a serene hill setting.',
//             photos: [
//                 'https://images.unsplash.com/photo-1588668214407-6ea9a6d8c272?w=800&q=80',
//                 'https://images.unsplash.com/photo-1620803567706-e7e221360ab7?w=800&q=80',
//                 'https://images.unsplash.com/photo-1594833215234-ddab0ae20e98?w=800&q=80'
//             ],
//             nearby: [
//                 { name: 'Gabbar Hill', desc: 'Holy hill with the Akhand Jyot.', photo: 'https://images.unsplash.com/photo-1506744626753-766743c5bdf1?w=600&q=80' },
//                 { name: 'Mansarovar', desc: 'Sacred tank near the shrine.', photo: 'https://images.unsplash.com/photo-1517409217643-fc02db0d2bbf?w=600&q=80' }
//             ]
//         },
//         'Pavagadh': {
//             description: 'Pavagadh is known for Kalika Mata at the summit and the Champaner heritage landscape — a blend of nature and devotion.',
//             photos: [
//                 'https://images.unsplash.com/photo-1602693822187-5757715fbc72?w=800&q=80',
//                 'https://images.unsplash.com/photo-1586561571477-96a25b169b22?w=800&q=80',
//                 'https://images.unsplash.com/photo-1593988604313-5a04f4754593?w=800&q=80'
//             ],
//             nearby: [
//                 { name: 'Champaner', desc: 'UNESCO heritage with historic mosques and forts.', photo: 'https://images.unsplash.com/photo-1612053641281-2ccce9754f9a?w=600&q=80' },
//                 { name: 'Vada Talav', desc: 'Calm lake at the foothills.', photo: 'https://images.unsplash.com/photo-1439853949127-fa647821eba0?w=600&q=80' }
//             ]
//         }
//     };

//     $scope.viewCityForecast = function (pred) {
//         $scope.selectedCity = pred;
//         $scope.selectedCityData = cityExtraData[pred.temple] || {};
//         $scope.selectedCityStats.today = Math.floor(Math.random() * 8000) + 12000;
//         $scope.selectedCityStats.month = $scope.selectedCityStats.today * 25 + Math.floor(Math.random() * 15000);
//         $scope.selectedCityStats.year = $scope.selectedCityStats.month * 11 + Math.floor(Math.random() * 20000);

//         $timeout(function () {
//             const cc = chartColors();
//             const ctx1 = document.getElementById('monthlyChart');
//             if (ctx1) {
//                 if (monthlyChartInstance) monthlyChartInstance.destroy();
//                 const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
//                 const base = pred.predictedFootfall;
//                 const data = labels.map(function (m, index) {
//                     const spike = (index > 6 && index < 10) ? 1.4 : Math.random() * 0.4 + 0.8;
//                     return Math.floor(base * spike);
//                 });
//                 monthlyChartInstance = new Chart(ctx1, {
//                     type: 'bar',
//                     data: {
//                         labels: labels,
//                         datasets: [{ label: 'Est. daily visitors', data: data, backgroundColor: cc.bar, borderColor: cc.barBorder, borderWidth: 1 }]
//                     },
//                     options: {
//                         responsive: true,
//                         maintainAspectRatio: false,
//                         plugins: { legend: { labels: { color: cc.legend } } },
//                         scales: {
//                             x: { ticks: { color: cc.tick }, grid: { color: cc.grid } },
//                             y: { ticks: { color: cc.tick }, grid: { color: cc.grid } }
//                         }
//                     }
//                 });
//             }
//             const ctx2 = document.getElementById('peakHoursChart');
//             if (ctx2) {
//                 if (peakHoursChartInstance) peakHoursChartInstance.destroy();
//                 const hours = ['6 AM', '8 AM', '10 AM', '12 PM', '2 PM', '4 PM', '6 PM', '8 PM', '10 PM'];
//                 const hourlyData = [1500, 3500, 4200, 2000, 1500, 2800, 5000, 3800, 800];
//                 peakHoursChartInstance = new Chart(ctx2, {
//                     type: 'line',
//                     data: {
//                         labels: hours,
//                         datasets: [{
//                             label: 'Hourly flow',
//                             data: hourlyData,
//                             borderColor: cc.line,
//                             backgroundColor: cc.lineFill,
//                             fill: true,
//                             tension: 0.4,
//                             pointBackgroundColor: cc.line
//                         }]
//                     },
//                     options: {
//                         responsive: true,
//                         maintainAspectRatio: false,
//                         plugins: { legend: { labels: { color: cc.legend } } },
//                         scales: {
//                             x: { ticks: { color: cc.tick }, grid: { color: 'transparent' } },
//                             y: { ticks: { color: cc.tick }, grid: { color: cc.grid } }
//                         }
//                     }
//                 });
//             }
//         }, 300);
//     };

//     let leafletMap = null;
//     $scope.loadMap = function () {
//         $http.get(API_BASE + '/traffic').then(function () {
//             $timeout(function () {
//                 const isLight = document.documentElement.getAttribute('data-theme') === 'light';
//                 const tileUrl = isLight
//                     ? 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png'
//                     : 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
//                 if (!leafletMap) {
//                     leafletMap = L.map('liveMap').setView([22.6708, 71.5724], 7);
//                     L.tileLayer(tileUrl, { attribution: '&copy; OpenStreetMap contributors' }).addTo(leafletMap);
//                 } else {
//                     leafletMap.eachLayer(function (layer) {
//                         if (layer instanceof L.TileLayer) { leafletMap.removeLayer(layer); }
//                     });
//                     L.tileLayer(tileUrl, { attribution: '&copy; OpenStreetMap contributors' }).addTo(leafletMap);
//                     leafletMap.invalidateSize();
//                 }
//                 leafletMap.eachLayer(function (layer) {
//                     if (layer instanceof L.CircleMarker) leafletMap.removeLayer(layer);
//                 });
//                 const temples = [
//                     { name: 'Somnath Temple', lat: 20.8880, lng: 70.4012, devs: 45000, cap: 50000 },
//                     { name: 'Dwarka Temple', lat: 22.2394, lng: 68.9676, devs: 15000, cap: 30000 },
//                     { name: 'Ambaji Temple', lat: 24.3315, lng: 72.8517, devs: 39000, cap: 40000 },
//                     { name: 'Pavagadh Temple', lat: 22.4646, lng: 73.5226, devs: 8000, cap: 20000 }
//                 ];
//                 temples.forEach(function (t) {
//                     const ratio = t.devs / t.cap;
//                     let color = ratio > 0.85 ? 'red' : (ratio > 0.6 ? 'orange' : 'green');
//                     L.circleMarker([t.lat, t.lng], {
//                         radius: 14, fillColor: color, color: '#fff', weight: 2, fillOpacity: 0.9
//                     }).addTo(leafletMap).bindPopup('<b>' + t.name + '</b><br>Present: ' + t.devs + '<br>Status: <b style="color:' + color + '">' + color.toUpperCase() + '</b>');
//                 });
//             }, 300);
//         });
//     };

//     $scope.loadTickets = function () {
//         if (!$scope.firebaseUser) return;
//         const url = $scope.firebaseUser.role === 'ADMIN'
//             ? API_BASE + '/tickets/all_mock'
//             : API_BASE + '/tickets/' + $scope.firebaseUser.uid;
//         $http.get(url).then(function (res) {
//             $scope.myTickets = res.data;
//         }).catch(function () { $scope.myTickets = []; });
//     };

//     $scope.calculateWaitTime = function () {
//         const timeMap = { 'Somnath': 45, 'Dwarka': 25, 'Ambaji': 60, 'Pavagadh': 15 };
//         $scope.bookingWaitTime = timeMap[$scope.ticketForm.temple] || 30;
//     };

//     $scope.addMember = function () {
//         if ($scope.ticketForm.members.length >= 5) {
//             return showToast('Maximum 5 members per E-Pass.', 'warning');
//         }
//         $scope.ticketForm.members.push({ name: '', aadhaar: '' });
//     };

//     $scope.removeMember = function (index) {
//         $scope.ticketForm.members.splice(index, 1);
//     };

//     $scope.bookTicket = function () {
//         for (let i = 0; i < $scope.ticketForm.members.length; i++) {
//             const m = $scope.ticketForm.members[i];
//             if (!m.name || !String(m.name).trim()) {
//                 return showToast('Enter full name for pilgrim ' + (i + 1) + '.', 'error');
//             }
//             if (!/^\d{12}$/.test(m.aadhaar)) {
//                 return showToast('Invalid Aadhaar for ' + (m.name || 'member') + ' (12 digits required).', 'error');
//             }
//         }
//         const payload = {
//             name: String($scope.ticketForm.members[0].name).trim(),
//             members: $scope.ticketForm.members,
//             temple: $scope.ticketForm.temple,
//             userId: $scope.firebaseUser.uid,
//             estimatedWaitTime: $scope.bookingWaitTime
//         };
//         $http.post(API_BASE + '/tickets', payload).then(function () {
//             $scope.ticketForm.members = [{ name: $scope.firebaseUser.name || '', aadhaar: $scope.firebaseUser.aadhaar || '' }];
//             $scope.loadTickets();
//             showToast('E-Pass created. May your visit be blessed. 🙏', 'success');
//             $scope.notifications.unshift({ text: 'New E-Pass for ' + payload.temple + '.', type: 'timer' });
//         }).catch(function (e) {
//             const msg = (e.data && e.data.error) ? e.data.error : 'Could not create pass';
//             showToast(msg, 'error');
//         });
//     };

//     $scope.deleteTicket = function (id) {
//         if (!confirm('Cancel this E-Pass?')) return;
//         $http.delete(API_BASE + '/tickets/' + id).then(function () {
//             showToast('Pass cancelled.', 'info');
//             $scope.loadTickets();
//         }).catch(function () { showToast('Could not cancel pass.', 'error'); });
//     };

//     $scope.updateTicketStatus = function (ticket, status) {
//         $http.patch(API_BASE + '/tickets/' + ticket._id + '/status', { status: status }).then(function (res) {
//             angular.extend(ticket, res.data);
//             showToast('Pass status updated.', 'success');
//         }).catch(function () { showToast('Could not update status.', 'error'); });
//     };

//     $scope.loadParkings = function () {
//         if (!$scope.firebaseUser) return;
//         const url = $scope.firebaseUser.role === 'ADMIN'
//             ? API_BASE + '/parking/all'
//             : API_BASE + '/parking/' + $scope.firebaseUser.uid;
//         $http.get(url).then(function (res) {
//             $scope.myParkings = res.data;
//         }).catch(function () {
//             $scope.myParkings = [];
//         });
//     };

//     $scope.bookParking = function () {
//         if (!$scope.parkingForm.vehicleNumber) {
//             return showToast('Enter vehicle number.', 'error');
//         }
//         const payload = {
//             city: $scope.parkingForm.city,
//             vehicleNumber: $scope.parkingForm.vehicleNumber.toUpperCase(),
//             vehicleType: $scope.parkingForm.vehicleType
//         };
//         $http.post(API_BASE + '/parking', payload).then(function (res) {
//             $scope.myParkings = $scope.myParkings || [];
//             $scope.myParkings.unshift(res.data);
//             showToast('Parking saved for ' + res.data.vehicleNumber + ' at ' + res.data.city + '.', 'success');
//             $scope.parkingForm.vehicleNumber = '';
//         }).catch(function (e) {
//             const msg = (e.data && e.data.error) ? e.data.error : 'Could not save parking';
//             showToast(msg, 'error');
//         });
//     };

//     $scope.loadAlerts = function () {
//         $http.get(API_BASE + '/alerts').then(function (res) { $scope.alerts = res.data; });
//     };

//     $scope.triggerAlert = function (type, textDesc) {
//         function send(loc) {
//             const payload = { type: type, location: loc, description: textDesc };
//             $http.post(API_BASE + '/alerts', payload).then(function () {
//                 $scope.loadAlerts();
//                 showToast('Alert sent to safety desk.', 'error');
//             }).catch(function () { showToast('Could not send alert.', 'error'); });
//         }
//         if (navigator.geolocation) {
//             navigator.geolocation.getCurrentPosition(function (pos) {
//                 send('GPS: ' + pos.coords.latitude.toFixed(4) + ', ' + pos.coords.longitude.toFixed(4));
//             }, function () {
//                 send('Location: main access (approx.)');
//             });
//         } else {
//             send('Location: main access (approx.)');
//         }
//     };

//     $scope.resolveAlert = function (id) {
//         $http.put(API_BASE + '/alerts/' + id + '/resolve').then(function () {
//             $scope.loadAlerts();
//             showToast('Marked resolved.', 'success');
//         }).catch(function () { showToast('Could not resolve.', 'error'); });
//     };

//     $scope.loadUsers = function () {
//         $http.get(API_BASE + '/users').then(function (res) { $scope.systemUsers = res.data; });
//     };

//     $scope.loadAdminStats = function () {
//         $http.get(API_BASE + '/admin/stats').then(function (res) {
//             $scope.adminStats = res.data;
//         }).catch(function () { $scope.adminStats = null; });
//     };

//     $scope.updateUserRole = function (u, role) {
//         $http.patch(API_BASE + '/users/' + u.uid, { role: role }).then(function (res) {
//             angular.extend(u, res.data);
//             if ($scope.firebaseUser && $scope.firebaseUser.uid === u.uid) {
//                 $scope.firebaseUser.role = res.data.role;
//             }
//             showToast('Role updated.', 'success');
//         }).catch(function (e) {
//             const msg = (e.data && e.data.error) ? e.data.error : 'Update failed';
//             showToast(msg, 'error');
//             $scope.loadUsers();
//         });
//     };

//     $scope.loadDataForTab = function (tab) {
//         if (tab === 'dashboard') $scope.loadPredictions();
//         if (tab === 'map') $scope.loadMap();
//         if (tab === 'queue') $scope.loadTickets();
//         if (tab === 'parking') $scope.loadParkings();
//         if (tab === 'emergency') $scope.loadAlerts();
//         if (tab === 'admin' && $scope.firebaseUser && $scope.firebaseUser.role === 'ADMIN') {
//             $scope.loadUsers();
//             $scope.loadAdminStats();
//         }
//     };

//     $interval(function () {
//         if (!$scope.isLoggedIn || !$scope.myTickets || !$scope.myTickets.length) return;
//         $scope.myTickets.forEach(function (t) {
//             if (t.status === 'WAITING' && t.estimatedWaitTime > 0) {
//                 t.estimatedWaitTime -= 1;
//             }
//         });
//     }, 60000);
// }]);

const app = angular.module('crowdApp', []);

// ─── HTTP Interceptor: wraps Firebase token in $q so Angular digest fires ───
app.config(['$httpProvider', function ($httpProvider) {
    $httpProvider.interceptors.push(['$q', function ($q) {
        return {
            request: function (config) {
                const url = config.url || '';
                if (url.indexOf('/api/') !== -1 && url.indexOf('public-config') === -1) {
                    const user = typeof firebase !== 'undefined' && firebase.auth ? firebase.auth().currentUser : null;
                    if (user) {
                        var deferred = $q.defer();
                        user.getIdToken(false).then(function (token) {
                            config.headers = config.headers || {};
                            config.headers.Authorization = 'Bearer ' + token;
                            deferred.resolve(config);
                        }).catch(function () { deferred.resolve(config); });
                        return deferred.promise;
                    }
                }
                return config;
            }
        };
    }]);
}]);

function chartColors() {
    const g = (n, d) => (getComputedStyle(document.documentElement).getPropertyValue(n).trim() || d);
    return {
        tick: g('--chart-tick', '#8b949e'), grid: g('--chart-grid', 'rgba(255,255,255,0.06)'),
        legend: g('--chart-legend', '#e6edf3'), bar: g('--chart-bar', 'rgba(201,162,39,0.55)'),
        barBorder: g('--chart-bar-border', '#c9a227'), line: g('--chart-line', '#3ea8a8'),
        lineFill: g('--chart-line-fill', 'rgba(62,168,168,0.2)')
    };
}

app.directive('qrcode', function () {
    return {
        restrict: 'A',
        link: function (scope, element, attrs) {
            attrs.$observe('qrcode', function (value) {
                if (!value) return;
                element.empty();
                new QRCode(element[0], {
                    text: value, width: 150, height: 150,
                    colorDark: getComputedStyle(document.documentElement).getPropertyValue('--qr-dark').trim() || '#1a1510',
                    colorLight: getComputedStyle(document.documentElement).getPropertyValue('--qr-light').trim() || '#fffef8',
                    correctLevel: QRCode.CorrectLevel.H
                });
            });
        }
    };
});

app.controller('MainCtrl', ['$scope', '$http', '$timeout', '$interval', function ($scope, $http, $timeout, $interval) {
    const API_BASE = (window.location.origin || '') + '/api';
    let fbAppInit = false;

    // FIX #6 – default notifications (fresh copy reset per session)
    const DEFAULT_NOTIFICATIONS = [
        { text: 'Somnath parking area is busy — plan extra time.', type: 'traffic' },
        { text: 'High gathering reported near Dwarka main corridor.', type: 'high' },
        { text: 'Check your E-Pass validity before travel.', type: 'timer' },
        { text: 'Temple operations are running normally.', type: 'low' }
    ];

    $scope.authReady = false;

    function initFirebaseFromConfig(cfg) {
        if (!cfg || !cfg.apiKey) return;
        try {
            if (!firebase.apps || firebase.apps.length === 0) firebase.initializeApp(cfg);
            fbAppInit = true;
            firebase.auth().onAuthStateChanged(function (user) {
                $timeout(function () { $scope.authReady = true; });
                if (!user) { $timeout(function () { $scope.isLoggedIn = false; }); return; }
                if ($scope._skipAuthProfileFetch) return;
                if (!$scope.isLoggedIn) _fetchProfileFromDB(user);
            });
        } catch (e) {
            console.error('Firebase Init Error:', e);
            $timeout(function () { $scope.authReady = true; });
        }
    }

    $http.get(API_BASE + '/public-config').then(function (res) {
        initFirebaseFromConfig(res.data && res.data.firebase);
    }).catch(function () {
        $timeout(function () { $scope.authReady = true; });
        showToast('Could not load app config. Check server .env.', 'error');
    });

    $scope.isLoggedIn     = false;
    $scope.authMode       = 'login';
    $scope.authForm       = { email: '', password: '', name: '', mobile: '', aadhaar: '' };
    $scope.firebaseUser   = null;
    $scope.systemUsers    = [];
    $scope.adminStats     = null;
    $scope.currentTab     = 'dashboard';
    $scope.adminTab       = 'overview';
    $scope.selectedCity   = null;
    $scope.searchQuery    = '';
    $scope.adminSearch    = '';
    $scope.mobileMenuOpen = false;
    $scope.predictions    = [];
    $scope.myTickets      = [];
    $scope.myParkings     = [];
    $scope.alerts         = [];
    $scope.allTickets     = [];
    $scope.allParkings    = [];
    $scope.bookingWaitTime = 45;
    $scope.showNotifs     = false;
    $scope.showProfileMenu = false;
    $scope.editingProfile  = false;
    $scope.editProfileData = { aadhaar: '' };
    $scope.ticketForm  = { members: [{ name: '', aadhaar: '' }], temple: 'Somnath' };
    $scope.parkingForm = { city: 'Somnath', vehicleNumber: '', vehicleType: '4-Wheeler' };
    $scope.notifications = angular.copy(DEFAULT_NOTIFICATIONS);

    $scope.switchAuthMode = function (mode) {
        $scope.authMode = mode;
        $scope.authForm = { email: '', password: '', name: '', mobile: '', aadhaar: '' };
    };

    $scope.loginUser = function () {
        if (!fbAppInit) return showToast('Sign-in not ready — check server .env.', 'error');
        if (!$scope.authForm.email || !$scope.authForm.password) return showToast('Enter email and password.', 'warning');
        $scope._skipAuthProfileFetch = true;
        firebase.auth().signInWithEmailAndPassword($scope.authForm.email, $scope.authForm.password)
            .then(function (cred) { $scope._skipAuthProfileFetch = false; _fetchProfileFromDB(cred.user); })
            .catch(function (err) {
                $scope._skipAuthProfileFetch = false;
                showToast((['auth/user-not-found','auth/wrong-password','auth/invalid-credential'].includes(err.code)) ? 'Invalid email or password.' : err.message, 'error');
            });
    };

    $scope.registerUser = function () {
        if (!fbAppInit) return showToast('Not ready — check server .env.', 'error');
        const f = $scope.authForm;
        if (!f.email || !f.password || !f.name || !f.mobile || !f.aadhaar) return showToast('All fields are mandatory.', 'warning');
        const mob = f.mobile.replace(/\s+/g, '');
        if (!/^\d{10}$/.test(mob))       return showToast('Mobile must be exactly 10 digits.', 'warning');
        if (!/^\d{12}$/.test(f.aadhaar)) return showToast('Aadhaar must be exactly 12 digits.', 'warning');
        if (f.password.length < 8)        return showToast('Password: min 8 characters.', 'warning');
        if (!/[0-9]/.test(f.password))    return showToast('Password: include at least one number.', 'warning');
        if (!/[A-Z]/.test(f.password))    return showToast('Password: include at least one uppercase letter.', 'warning');
        if (!/[!@#$%^&*()\-_=+\[\]{};':"\\|,.<>/?]/.test(f.password)) return showToast('Password: include at least one special character.', 'warning');
        $scope._skipAuthProfileFetch = true;
        firebase.auth().createUserWithEmailAndPassword(f.email, f.password)
            .then(function (cred) {
                showToast('Account created. Syncing…', 'info');
                $http.post(API_BASE + '/users', { uid: cred.user.uid, email: f.email, name: f.name, mobile: mob, aadhaar: f.aadhaar })
                    .then(function (res) { $scope._skipAuthProfileFetch = false; _handleSuccessfulLogin(res.data); })
                    .catch(function (e) { $scope._skipAuthProfileFetch = false; showToast('Sync error: ' + ((e.data && e.data.error) || 'failed'), 'error'); firebase.auth().signOut(); });
            })
            .catch(function (err) {
                $scope._skipAuthProfileFetch = false;
                showToast(err.code === 'auth/email-already-in-use' ? 'Email already registered.' : err.message, 'error');
            });
    };

// Google Sign-In — Refactored for reliability
$scope.googleSignIn = function () {
    if (!fbAppInit) return showToast('Firebase not initialized. Check your configuration.', 'error');
    
    const provider = new firebase.auth.GoogleAuthProvider();
    // Use popup for better UX on desktop
    firebase.auth().signInWithPopup(provider)
        .then(function (result) {
            const user = result.user;
            showToast('Authenticating with DivyaPath...', 'info');
            
            // Check if user exists in our DB
            $http.get(API_BASE + '/users/' + user.uid)
                .then(function (res) {
                    _handleSuccessfulLogin(res.data);
                    showToast('Welcome back, ' + (res.data.name || 'Devotee'), 'success');
                })
                .catch(function (err) {
                    if (err.status === 404) {
                        // User doesn't exist, create profile
                        const newProfile = {
                            uid: user.uid,
                            email: user.email,
                            name: user.displayName || 'Devotee',
                            mobile: '',
                            aadhaar: ''
                        };
                        $http.post(API_BASE + '/users', newProfile)
                            .then(function (res) {
                                _handleSuccessfulLogin(res.data);
                                showToast('Account created successfully!', 'success');
                            })
                            .catch(function (postErr) {
                                console.error('Profile creation failed:', postErr);
                                showToast('Could not sync profile. Please try again.', 'error');
                                firebase.auth().signOut();
                            });
                    } else {
                        console.error('User fetch failed:', err);
                        showToast('Server error during sign-in.', 'error');
                        firebase.auth().signOut();
                    }
                });
        })
        .catch(function (error) {
            console.error('Google Sign-In Error:', error);
            if (error.code === 'auth/popup-closed-by-user') return;
            
            let msg = 'Google Sign-In failed: ' + error.message;
            if (error.code === 'auth/unauthorized-domain') {
                msg = 'This domain is not authorized. Add localhost:3000 to Firebase Console.';
            }
            showToast(msg, 'error');
        });
};

    $scope.forgotPassword = function () {
        const email = ($scope.authForm.email || '').trim();
        if (!email) return showToast('Enter your registered email first.', 'warning');
        if (!fbAppInit) return showToast('App not ready.', 'error');
        firebase.auth().sendPasswordResetEmail(email)
            .then(function () { showToast('Reset link sent to ' + email + '.', 'success'); $scope.authMode = 'login'; })
            .catch(function (err) { showToast(err.code === 'auth/user-not-found' ? 'No account with this email.' : err.message, 'error'); });
    };

    function _fetchProfileFromDB(fbUser) {
        $http.get(API_BASE + '/users/' + fbUser.uid)
            .then(function (res) { _handleSuccessfulLogin(res.data); })
            .catch(function (err) {
                showToast(err.status === 404 ? 'Profile not found. Please register.' : 'Could not load profile. Try again.', 'error');
                firebase.auth().signOut();
            });
    }

    function _handleSuccessfulLogin(dbUser) {
        $timeout(function () {
            $scope.isLoggedIn   = true;
            $scope.firebaseUser = dbUser;
            $scope.editProfileData = { aadhaar: dbUser.aadhaar || '' };
            // FIX #6 – always start with a fresh notification set
            $scope.notifications = angular.copy(DEFAULT_NOTIFICATIONS);
            if (dbUser.role === 'ADMIN') $scope.notifications.unshift({ text: 'Admin session started — ' + new Date().toLocaleTimeString(), type: 'timer' });
            $scope.ticketForm.members = [{ name: dbUser.name || '', aadhaar: dbUser.aadhaar || '' }];
            showToast('Welcome, ' + (dbUser.name || 'devotee') + ' 🙏', 'success');
            $scope.loadDataForTab('dashboard');
        });
    }

$scope.logoutUser = function () {
        // Wipe notifications IMMEDIATELY (synchronous) so they never appear to the next user
        $scope.notifications = [];
        $scope.showNotifs = false;
        if (fbAppInit) firebase.auth().signOut().then(_completeLogout).catch(function (e) { showToast(e.message, 'error'); });
        else _completeLogout();
    };
    function _completeLogout() {
        $timeout(function () {
            $scope.isLoggedIn = false; $scope.authMode = 'login';
            $scope.authForm = { email: '', password: '', name: '', mobile: '', aadhaar: '' };
            $scope.firebaseUser = null; $scope.selectedCity = null;
            $scope.showProfileMenu = false; $scope.adminStats = null;
            $scope.myTickets = []; $scope.myParkings = []; $scope.alerts = [];
            $scope.allTickets = []; $scope.allParkings = []; $scope.systemUsers = [];
            $scope.predictions = []; $scope.adminTab = 'overview';
            // FIX #6 – wipe notifications so next user doesn't see previous user's data
            $scope.notifications = angular.copy(DEFAULT_NOTIFICATIONS);
            showToast('Signed out successfully.', 'info');
        });
    }

    function applyTheme(t) {
        document.documentElement.setAttribute('data-theme', t);
        try { localStorage.setItem('divyapath-theme', t); } catch (e) {}
        $scope.theme = t;
        $timeout(function () {
            if ($scope.selectedCity) $scope.viewCityForecast($scope.selectedCity);
            if ($scope.currentTab === 'map') $scope.loadMap();
        }, 0);
    }
    try { applyTheme(localStorage.getItem('divyapath-theme') === 'light' ? 'light' : 'dark'); }
    catch (e) { applyTheme('dark'); }
    $scope.toggleTheme = function () { applyTheme($scope.theme === 'light' ? 'dark' : 'light'); };

    $scope.toggleNotifications = function (e) { if (e) e.stopPropagation(); $scope.showNotifs = !$scope.showNotifs; $scope.showProfileMenu = false; };
    $scope.deleteNotification  = function (i) { $scope.notifications.splice(i, 1); };
    $scope.toggleProfile = function (e) {
        if (e) e.stopPropagation(); $scope.showProfileMenu = !$scope.showProfileMenu; $scope.showNotifs = false;
        if ($scope.showProfileMenu && $scope.firebaseUser) { $scope.editProfileData.aadhaar = $scope.firebaseUser.aadhaar || ''; $scope.editingProfile = false; }
    };
    $scope.saveProfile = function () {
        if (!/^\d{12}$/.test($scope.editProfileData.aadhaar)) return showToast('Aadhaar must be 12 digits.', 'warning');
        $http.post(API_BASE + '/users', angular.extend({}, $scope.firebaseUser, { aadhaar: $scope.editProfileData.aadhaar }))
            .then(function (res) { $scope.firebaseUser = res.data; $scope.editingProfile = false; showToast('Profile updated.', 'success'); })
            .catch(function () { showToast('Could not update profile.', 'error'); });
    };
    $scope.closeDropdowns = function () {
        $scope.showNotifs = $scope.showProfileMenu = false;
        if (window.innerWidth <= 768) $scope.mobileMenuOpen = false;
    };

    $scope.setTab = function (tab) {
        $scope.currentTab = tab; $scope.selectedCity = null;
        $scope.mobileMenuOpen = $scope.showProfileMenu = $scope.showNotifs = false;
        $scope.loadDataForTab(tab);
        if (tab === 'map') $timeout(function () { if (leafletMap) leafletMap.invalidateSize(); }, 300);
        if (tab === 'queue') $scope.calculateWaitTime();
    };
    $scope.setAdminTab = function (t) { $scope.adminTab = t; };

    function showToast(msg, type) {
        const c = document.getElementById('toast-container');
        if (!c) return;
        const t = document.createElement('div');
        t.className = 'toast ' + (type || 'info');
        const icons = { success: 'fa-circle-check', error: 'fa-circle-exclamation', warning: 'fa-triangle-exclamation', info: 'fa-circle-info' };
        t.innerHTML = '<i class="fa-solid ' + (icons[type] || icons.info) + '"></i><span>' + msg + '</span>';
        c.appendChild(t);
        setTimeout(function () { t.style.opacity = '0'; t.style.transform = 'translateX(110%)'; setTimeout(function () { t.remove(); }, 400); }, 4000);
    }

    $scope.loadDataForTab = function (tab) {
        if (tab === 'dashboard') $scope.loadPredictions();
        if (tab === 'map')       $scope.loadMap();
        if (tab === 'queue')     $scope.loadTickets();
        if (tab === 'parking')   $scope.loadParkings();
        if (tab === 'emergency') $scope.loadAlerts();
        if (tab === 'admin' && $scope.firebaseUser && $scope.firebaseUser.role === 'ADMIN') $scope.loadAdminData();
    };

    $scope.loadPredictions = function () { $http.get(API_BASE + '/predictions').then(function (res) { $scope.predictions = res.data; }); };
    $scope.loadTickets = function () {
        if (!$scope.firebaseUser) return;
        $http.get($scope.firebaseUser.role === 'ADMIN' ? API_BASE + '/tickets/all_mock' : API_BASE + '/tickets/' + $scope.firebaseUser.uid)
            .then(function (res) { $scope.myTickets = res.data; }).catch(function () { $scope.myTickets = []; });
    };
    $scope.loadParkings = function () {
        if (!$scope.firebaseUser) return;
        $http.get($scope.firebaseUser.role === 'ADMIN' ? API_BASE + '/parking/all' : API_BASE + '/parking/' + $scope.firebaseUser.uid)
            .then(function (res) { $scope.myParkings = res.data; }).catch(function () { $scope.myParkings = []; });
    };
    $scope.loadAlerts = function () { $http.get(API_BASE + '/alerts').then(function (res) { $scope.alerts = res.data; }); };
    $scope.loadUsers  = function () { $http.get(API_BASE + '/users').then(function (res) { $scope.systemUsers = res.data; }); };
    $scope.loadAdminStats = function () { $http.get(API_BASE + '/admin/stats').then(function (res) { $scope.adminStats = res.data; }).catch(function () { $scope.adminStats = null; }); };
    $scope.loadAdminData = function () {
        $scope.loadAdminStats(); $scope.loadUsers(); $scope.loadAlerts();
        $http.get(API_BASE + '/tickets/all_mock').then(function (res) { $scope.allTickets = res.data; }).catch(function () { $scope.allTickets = []; });
        $http.get(API_BASE + '/parking/all').then(function (res) { $scope.allParkings = res.data; }).catch(function () { $scope.allParkings = []; });
    };

    // Admin helpers
    $scope.getOpenAlerts     = function () { return ($scope.alerts || []).filter(function (a) { return !a.resolved; }).length; };
    $scope.getResolvedAlerts = function () { return ($scope.alerts || []).filter(function (a) { return a.resolved; }).length; };
    $scope.getTicketsByStatus = function (status) { return ($scope.allTickets || []).filter(function (t) { return t.status === status; }).length; };

    $scope.calculateWaitTime = function () { $scope.bookingWaitTime = ({ Somnath: 45, Dwarka: 25, Ambaji: 60, Pavagadh: 15 })[$scope.ticketForm.temple] || 30; };
    $scope.addMember    = function () { if ($scope.ticketForm.members.length >= 5) return showToast('Max 5 members.', 'warning'); $scope.ticketForm.members.push({ name: '', aadhaar: '' }); };
    $scope.removeMember = function (i) { $scope.ticketForm.members.splice(i, 1); };
    $scope.bookTicket = function () {
        for (let i = 0; i < $scope.ticketForm.members.length; i++) {
            const m = $scope.ticketForm.members[i];
            if (!m.name || !m.name.trim()) return showToast('Enter name for pilgrim ' + (i + 1) + '.', 'error');
            if (!/^\d{12}$/.test(m.aadhaar)) return showToast('Invalid Aadhaar for ' + (m.name || 'member') + '.', 'error');
        }
        $http.post(API_BASE + '/tickets', {
            name: $scope.ticketForm.members[0].name.trim(), members: $scope.ticketForm.members,
            temple: $scope.ticketForm.temple, userId: $scope.firebaseUser.uid, estimatedWaitTime: $scope.bookingWaitTime
        }).then(function () {
            $scope.ticketForm.members = [{ name: $scope.firebaseUser.name || '', aadhaar: $scope.firebaseUser.aadhaar || '' }];
            $scope.loadTickets();
            $scope.notifications.unshift({ text: 'E-Pass booked for ' + $scope.ticketForm.temple, type: 'timer' });
            showToast('E-Pass created. Jai Ho! 🙏', 'success');
        }).catch(function (e) { showToast((e.data && e.data.error) || 'Could not create pass.', 'error'); });
    };
    $scope.deleteTicket = function (id) {
        if (!confirm('Cancel this E-Pass?')) return;
        $http.delete(API_BASE + '/tickets/' + id).then(function () { showToast('Pass cancelled.', 'info'); $scope.loadTickets(); })
            .catch(function () { showToast('Could not cancel.', 'error'); });
    };
    $scope.updateTicketStatus = function (ticket, status) {
        $http.patch(API_BASE + '/tickets/' + ticket._id + '/status', { status: status })
            .then(function (res) { angular.extend(ticket, res.data); showToast('Status updated.', 'success'); })
            .catch(function () { showToast('Could not update status.', 'error'); });
    };
    $scope.bookParking = function () {
        if (!$scope.parkingForm.vehicleNumber) return showToast('Enter vehicle number.', 'error');
        $http.post(API_BASE + '/parking', { city: $scope.parkingForm.city, vehicleNumber: $scope.parkingForm.vehicleNumber.toUpperCase(), vehicleType: $scope.parkingForm.vehicleType })
            .then(function (res) { $scope.myParkings.unshift(res.data); $scope.parkingForm.vehicleNumber = ''; showToast('Parking confirmed.', 'success'); })
            .catch(function (e) { showToast((e.data && e.data.error) || 'Could not book parking.', 'error'); });
    };
    $scope.triggerAlert = function (type, desc) {
        function send(loc) {
            $http.post(API_BASE + '/alerts', { type: type, location: loc, description: desc })
                .then(function () { $scope.loadAlerts(); showToast('Emergency alert sent!', 'error'); })
                .catch(function () { showToast('Could not send alert.', 'error'); });
        }
        if (navigator.geolocation) navigator.geolocation.getCurrentPosition(function (p) { send('GPS: ' + p.coords.latitude.toFixed(4) + ', ' + p.coords.longitude.toFixed(4)); }, function () { send('Main access (approx.)'); });
        else send('Main access (approx.)');
    };
    $scope.resolveAlert = function (id) {
        $http.put(API_BASE + '/alerts/' + id + '/resolve')
            .then(function () { $scope.loadAlerts(); if ($scope.adminTab === 'alerts') $scope.loadAdminData(); showToast('Alert resolved.', 'success'); })
            .catch(function () { showToast('Could not resolve.', 'error'); });
    };
    $scope.updateUserRole = function (u, role) {
        $http.patch(API_BASE + '/users/' + u.uid, { role: role })
            .then(function (res) { angular.extend(u, res.data); if ($scope.firebaseUser && $scope.firebaseUser.uid === u.uid) $scope.firebaseUser.role = res.data.role; showToast('Role updated.', 'success'); })
            .catch(function (e) { showToast((e.data && e.data.error) || 'Update failed.', 'error'); $scope.loadUsers(); });
    };

    const cityData = {
        Somnath:  { description: 'Somnath is the first of twelve Jyotirlingas, situated on the Gujarat coast. Millions seek blessings at this legendary shore temple where the sea meets the sacred.', photos: ['images/s1.jpg','images/s2.jpg','images/s3.jpg'], nearby: [{ name:'Triveni Sangam', desc:'Holy confluence of Hiran, Kapila & Saraswati rivers.', photo:'images/s4.jpg' },{ name:'Bhalka Tirth', desc:'Sacred site linked to Lord Krishna\'s final lila.', photo:'images/s5.jpg' }] },
        Dwarka:   { description: 'Dwarka is among the sacred Char Dham, revered as Lord Krishna\'s kingdom. The Jagat Mandir and the deep blue sea evoke profound devotion.', photos: ['images/d1.jpg','images/d2.jpg','images/d3.jpg'], nearby: [{ name:'Bet Dwarka', desc:'Island associated with Krishna\'s earthly residence.', photo:'images/d4.jpg' },{ name:'Nageshwar Jyotirlinga', desc:'One of the twelve sacred Jyotirlingas.', photo:'images/d5.jpg' }] },
        Ambaji:   { description: 'Ambaji in the Arasur hills is a major Shakti Peeth. Devotees travel from across India to seek the divine blessings of Mata Amba.', photos: ['images/a1.jpg','images/a2.jpg','images/a3.jpg'], nearby: [{ name:'Gabbar Hill', desc:'Sacred hill with the eternal Akhand Jyot flame.', photo:'images/a4.jpg' },{ name:'Mansarovar', desc:'Holy tank adjacent to the shrine.', photo:'images/a5.jpg' }] },
        Pavagadh: { description: 'Pavagadh is home to Kalika Mata temple and the UNESCO Champaner heritage — a perfect blend of ancient devotion and natural beauty.', photos: ['images/p1.jpg','images/p2.jpg','images/p3.jpg'], nearby: [{ name:'Champaner', desc:'UNESCO heritage with historic mosques and forts.', photo:'images/p4.jpg' },{ name:'Vada Talav', desc:'Serene lake at the foothills.', photo:'images/p5.jpg' }] }
    };
    let monthlyChart = null, peakChart = null;
    $scope.selectedCityStats = { today: 0, month: 0, year: 0 };
    $scope.selectedCityData  = {};
    $scope.viewCityForecast = function (pred) {
        $scope.selectedCity = pred; $scope.selectedCityData = cityData[pred.temple] || {};
        $scope.selectedCityStats.today = Math.floor(Math.random() * 8000) + 12000;
        $scope.selectedCityStats.month = $scope.selectedCityStats.today * 25 + Math.floor(Math.random() * 15000);
        $scope.selectedCityStats.year  = $scope.selectedCityStats.month * 11 + Math.floor(Math.random() * 20000);
        $timeout(function () {
            const cc = chartColors();
            const c1 = document.getElementById('monthlyChart');
            if (c1) { if (monthlyChart) monthlyChart.destroy(); monthlyChart = new Chart(c1, { type:'bar', data:{ labels:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], datasets:[{ label:'Est. daily visitors', data:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map(function(m,i){return Math.floor(pred.predictedFootfall*((i>6&&i<10)?1.4:Math.random()*0.4+0.8));}), backgroundColor:cc.bar, borderColor:cc.barBorder, borderWidth:1 }] }, options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:{labels:{color:cc.legend}}}, scales:{x:{ticks:{color:cc.tick},grid:{color:cc.grid}},y:{ticks:{color:cc.tick},grid:{color:cc.grid}}} } }); }
            const c2 = document.getElementById('peakHoursChart');
            if (c2) { if (peakChart) peakChart.destroy(); peakChart = new Chart(c2, { type:'line', data:{ labels:['6AM','8AM','10AM','12PM','2PM','4PM','6PM','8PM','10PM'], datasets:[{ label:'Hourly flow', data:[1500,3500,4200,2000,1500,2800,5000,3800,800], borderColor:cc.line, backgroundColor:cc.lineFill, fill:true, tension:0.4, pointBackgroundColor:cc.line }] }, options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:{labels:{color:cc.legend}}}, scales:{x:{ticks:{color:cc.tick},grid:{color:'transparent'}},y:{ticks:{color:cc.tick},grid:{color:cc.grid}}} } }); }
        }, 300);
    };

    let leafletMap = null;
    $scope.loadMap = function () {
        $http.get(API_BASE + '/traffic').then(function () {
            $timeout(function () {
                const isLight = document.documentElement.getAttribute('data-theme') === 'light';
                const tile = isLight ? 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png' : 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
                if (!leafletMap) { leafletMap = L.map('liveMap').setView([22.6708, 71.5724], 7); L.tileLayer(tile, { attribution: '&copy; OpenStreetMap' }).addTo(leafletMap); }
                else { leafletMap.eachLayer(function (l) { if (l instanceof L.TileLayer) leafletMap.removeLayer(l); }); L.tileLayer(tile, { attribution: '&copy; OpenStreetMap' }).addTo(leafletMap); leafletMap.invalidateSize(); }
                leafletMap.eachLayer(function (l) { if (l instanceof L.CircleMarker) leafletMap.removeLayer(l); });
                [{ name:'Somnath Temple', lat:20.8880, lng:70.4012, devs:45000, cap:50000 },{ name:'Dwarka Temple', lat:22.2394, lng:68.9676, devs:15000, cap:30000 },{ name:'Ambaji Temple', lat:24.3315, lng:72.8517, devs:39000, cap:40000 },{ name:'Pavagadh Temple', lat:22.4646, lng:73.5226, devs:8000, cap:20000 }].forEach(function (t) {
                    const r = t.devs/t.cap, c = r>0.85?'red':(r>0.6?'orange':'green');
                    L.circleMarker([t.lat,t.lng],{radius:14,fillColor:c,color:'#fff',weight:2,fillOpacity:0.9}).addTo(leafletMap).bindPopup('<b>'+t.name+'</b><br>Present: '+t.devs+'<br>Status: <b style="color:'+c+'">'+c.toUpperCase()+'</b>');
                });
            }, 300);
        });
    };

    $interval(function () {
        if (!$scope.isLoggedIn || !$scope.myTickets) return;
        $scope.myTickets.forEach(function (t) { if (t.status === 'WAITING' && t.estimatedWaitTime > 0) t.estimatedWaitTime--; });
    }, 60000);
}]);