const AuthService = require('./auth.service');
const { successResponse, errorResponse } = require('../../common/responses');
const { sendMobileOTP } = require('../../services/sms.service');
const OtpModel = require('../../models/otp.model');

// Real OTP only: there is no master code. Only for a local/dev setup can one
// be switched on with MASTER_OTP_ENABLED=true (never in production).
const masterOtpAllowed = () => process.env.NODE_ENV !== 'production' && process.env.MASTER_OTP_ENABLED === 'true';
const isMasterCode = (role, otp) => masterOtpAllowed()
  && String(role).toLowerCase() !== 'student' && String(otp).trim() === '123456';
// OTPs are printed to the server log only outside production.
const logOtp = (label, to, otp) => {
  if (process.env.NODE_ENV === 'production') return;
  console.log('[dev] %s OTP for %s: %s', label, to, otp);
};
exports._isMasterCode = isMasterCode;
const User = require('../users/users.model');
const jwt = require('jsonwebtoken');

exports.login = async (req, res, next) => {
  try {
    const { email, password, role } = req.body;
    const data = await AuthService.login(email, password, role);
    return successResponse(res, `Login successful for portal: ${data.user.role}`, data);
  } catch (error) {
    if (error.status) return errorResponse(res, error.message, null, error.status);
    if (error.message.includes('Invalid email') || error.message.includes('password') || error.message.includes('portal')) {
      return errorResponse(res, error.message, null, 401);
    }
    next(error);
  }
};

exports.getMe = async (req, res, next) => {
  try {
    // req.user contains the decoded JWT
    return successResponse(res, 'Current user retrieved successfully', req.user);
  } catch (error) {
    next(error);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body;
    await AuthService.changePassword(req.user.userId, oldPassword, newPassword);
    return successResponse(res, 'Password changed successfully');
  } catch (error) {
    if (error.message.includes('Invalid old password')) {
      return errorResponse(res, error.message, null, 400);
    }
    next(error);
  }
};

exports.requestOtp = async (req, res, next) => {
    try {
        // Mobile OTP is the single sign-in method for student, parent and
        // teacher portals. Unknown numbers can register only as students;
        // parent/teacher accounts must already be created by the institute.
        // Older clients did not include `role` in this request. Treat that
        // safely as the public student sign-in flow instead of rejecting it as
        // a parent request.
        const requestedRole = String(req.body.role || 'student').toLowerCase();
        if (!['student', 'parent', 'teacher'].includes(requestedRole)) {
            return errorResponse(res, 'Mobile OTP is available for students, parents, and teachers only.', null, 400);
        }
        const rawPhone = req.body.mobileNumber || req.body.phone || req.body.phoneNumber || req.body.mobile;
        
        if (!rawPhone) {
            return errorResponse(res, "Mobile number is required", null, 400);
        }

        const cleanPhone = String(rawPhone).replace(/\D/g, '').slice(-10);
        if (cleanPhone.length !== 10) {
            return errorResponse(res, "Please enter a valid 10-digit mobile number", null, 400);
        }

        const result = await sendMobileOTP(cleanPhone);
        const otp = result.otp || Math.floor(100000 + Math.random() * 900000).toString();

        // Save generated OTP to database
        await OtpModel.create({ phone: cleanPhone, otp });

        logOtp('Mobile', cleanPhone, otp);

        return successResponse(res, "OTP sent successfully to mobile number", { phone: cleanPhone });
    } catch (err) {
        next(err);
    }
};

exports.verifyOtp = async (req, res, next) => {
    try {
        const { otp, isSignup, name, role } = req.body;
        const rawPhone = req.body.phone || req.body.mobileNumber || req.body.phoneNumber || req.body.mobile;
        const requestedRole = role || 'student';

        if (!['student', 'parent', 'teacher'].includes(String(requestedRole).toLowerCase())) {
            return errorResponse(res, 'Mobile OTP is available for students, parents, and teachers only.', null, 400);
        }

        if (!rawPhone || !otp) {
            return errorResponse(res, "Phone and OTP are required", null, 400);
        }

        const cleanPhone = String(rawPhone).replace(/\D/g, '').slice(-10);

        let user = await User.findOne({ phone: cleanPhone, role: requestedRole });

        // Typing the roll number in place of the OTP used to sign a student in.
        // Anyone knowing a mobile number and roll number could use it, so it is
        // gone; Roll No + password login (an admin setting) replaces it.
        const isRollNoBypass = false;

        // Everyone must enter the OTP that was actually sent (no master code).
        const isMasterOtp = isMasterCode(requestedRole, otp);
        if (!isRollNoBypass && !isMasterOtp) {
            // Find the OTP in DB
            const otpRecord = await OtpModel.findOne({ phone: cleanPhone, otp: otp });

            if (!otpRecord) {
                return errorResponse(res, "Invalid or expired OTP", null, 400);
            }

            if (!user) {
                if (String(requestedRole).toLowerCase() !== 'student') {
                    return errorResponse(res, `No registered ${String(requestedRole).toLowerCase()} account was found for this mobile number.`, null, 404);
                }
                // A matching phone signs in; an unknown student phone starts
                // the registration flow with a minimal profile.
                const Institute = require('../institutes/institutes.model');
                const defaultInstitute = await Institute.findOne();
                
                const defaultRole = requestedRole || 'student';
                const defaultFirstName = defaultRole === 'parent' ? 'Parent' : (defaultRole === 'teacher' ? 'Teacher' : 'Student');
                
                const userFields = {
                    firstName: defaultFirstName,
                    lastName: '',
                    phone: cleanPhone,
                    role: defaultRole,
                    instituteId: defaultInstitute ? defaultInstitute._id : null,
                    password: Math.random().toString(36).slice(-8) + 'A1!',
                    email: `${defaultRole}_${cleanPhone}_${Date.now()}@arkescholars.com`,
                    metadata: {
                        isProfileIncomplete: true
                    }
                };
                user = await User.create(userFields);
            }

            // OTP verified successfully, remove it from DB
            await OtpModel.deleteOne({ _id: otpRecord._id });
        }

        // The master-OTP path skips the lookup/registration above, so an
        // unknown number reached here with user === null and crashed.
        if (!user) {
            return errorResponse(res, `No registered ${String(requestedRole).toLowerCase()} account was found for this mobile number.`, null, 404);
        }

        // Generate Session ID for single-device verification
        const sessionId = Math.random().toString(36).substring(2, 15);
        user.activeSessionId = sessionId;
        await User.updateOne(
            { _id: user._id },
            { $set: { activeSessionId: sessionId, lastLoginAt: new Date() } }
        );

        // Generate JWT Token
        const token = jwt.sign(
            { userId: user._id, role: user.role, instituteId: user.instituteId, sessionId }, 
            process.env.JWT_SECRET || 'your_jwt_secret', 
            { expiresIn: '30d' }
        );

        const isNewUser = Boolean(
            !user.firstName || 
            user.firstName === 'Student' || 
            user.firstName === 'Parent' || 
            !user.metadata?.targetExam || 
            user.metadata?.isProfileIncomplete
        );

        return successResponse(res, isSignup ? "Registration successful" : "Login successful", {
            token,
            isNewUser,
            user: {
                id: user._id,
                _id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                phone: user.phone,
                role: user.role,
                metadata: user.metadata
            }
        });

    } catch (err) {
        // Handle MongoDB duplicate key errors gracefully
        if (err.code === 11000) {
            if (err.keyPattern?.email) {
                return errorResponse(res, "An account with this email already exists. Please log in instead.", null, 400);
            }
            if (err.keyPattern?.phone) {
                return errorResponse(res, "An account with this mobile number already exists. Please log in instead.", null, 400);
            }
            return errorResponse(res, "Account already exists. Please try logging in.", null, 400);
        }
        next(err);
    }
};

// Sliding session: a client with a still-valid token gets a fresh one, so a
// student who opens the app at least once a month is never signed out. The
// auth middleware has already checked the token, the account and the
// single-device sessionId before this runs.
exports.refreshToken = async (req, res, next) => {
    try {
        const { iat, exp, nbf, ...claims } = req.user;
        if (claims.isDeveloper) {
            return errorResponse(res, 'This token cannot be refreshed.', null, 403);
        }
        const payload = {
            ...claims,
            role: req.user.role,
            instituteId: req.user.instituteId,
            branchId: req.user.branchId,
        };
        const env = require('../../config/env');
        const token = jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
        return successResponse(res, 'Session refreshed', { token });
    } catch (err) {
        next(err);
    }
};

exports.verifyDevice = async (req, res, next) => {
    try {
        const { sessionId } = req.body;
        const user = req.user; // From verifyToken middleware

        if (user.activeSessionId !== sessionId) {
            return errorResponse(res, 'Session expired. Logged in from another device.', null, 401);
        }

        return successResponse(res, 'Session valid');
    } catch (err) {
        next(err);
    }
};

const { sendEmailOTP } = require('../../services/email.service');

exports.requestEmailOtp = async (req, res, next) => {
    try {
        const { email, role } = req.body;

        if (!email) {
            return errorResponse(res, "Email is required", null, 400);
        }
        
        const roleQuery = role === 'admin' ? 'admin' : role;

        const user = await User.findOne({ email: email.toLowerCase(), role: roleQuery });
        if (!user) {
            return errorResponse(res, `No ${role || 'user'} found with this email`, null, 404);
        }

        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        
        const result = await sendEmailOTP(email, otp);
        if (!result.success) {
            // Say so plainly instead of pretending it was sent.
            console.error('[email OTP] not sent to %s: %s', email.toLowerCase(), result.message);
            return errorResponse(res, "Could not send the OTP email right now. Please try again in a few minutes or contact support.", null, 503);
        }
        await OtpModel.create({ email: email.toLowerCase(), otp });
        logOtp('Email', email.toLowerCase(), otp);
        return successResponse(res, "OTP sent successfully to email");
    } catch (err) {
        next(err);
    }
};

exports.verifyEmailOtp = async (req, res, next) => {
    try {
        const { email, otp, role } = req.body;

        if (!email || !otp) {
            return errorResponse(res, "Email and OTP are required", null, 400);
        }

        const roleQuery = role === 'admin' ? 'admin' : role;

        const user = await User.findOne({ email: email.toLowerCase(), role: roleQuery });
        if (!user) {
            return errorResponse(res, "Invalid user credentials", null, 401);
        }

        // Everyone must enter the OTP that was actually emailed (no master code).
        const isMasterOtp = isMasterCode(user.role, otp);
        let validOtp = null;
        if (!isMasterOtp) {
            validOtp = await OtpModel.findOne({ email: email.toLowerCase(), otp });
            if (!validOtp) {
                return errorResponse(res, "Invalid or expired OTP", null, 401);
            }
            // Delete OTP after successful verification
            await OtpModel.deleteOne({ _id: validOtp._id });
        }

        // Generate JWT
        const sessionId = Math.random().toString(36).substring(2, 15);
        user.activeSessionId = sessionId;
        await User.updateOne(
            { _id: user._id },
            { $set: { activeSessionId: sessionId, lastLoginAt: new Date() } }
        );

        const token = jwt.sign(
            { 
                userId: user._id, 
                role: user.role, 
                instituteId: user.instituteId,
                branchId: user.branchId,
                sessionId 
            },
            process.env.JWT_SECRET,
            { expiresIn: '30d' }
        );

        const userData = {
            _id: user._id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            phone: user.phone,
            role: user.role,
            profilePictureUrl: user.profilePictureUrl
        };

        return successResponse(res, "Login successful", { user: userData, token });
    } catch (err) {
        next(err);
    }
};

exports.developerMode = async (req, res, next) => {
    try {
        const { pin } = req.body;
        // Verify PIN
        if (pin !== '9999') {
            return errorResponse(res, "Invalid Developer PIN", null, 401);
        }
        
        // Ensure user is the developer
        const user = await User.findById(req.user.userId);
        if (!user || user.email !== 'developer.abhishek.0929@gmail.com') {
            return errorResponse(res, "Access Denied. You are not authorized for Developer Mode.", null, 403);
        }

        // Generate Developer Token
        const developerToken = jwt.sign(
            { userId: user._id, isDeveloper: true },
            process.env.JWT_SECRET || 'your_jwt_secret',
            { expiresIn: '1h' }
        );

        return successResponse(res, "Developer Mode Activated", { developerToken });
    } catch (err) {
        next(err);
    }
};

// Forgot / set password (students, when admin allows password login).
exports.forgotPasswordRequest = async (req, res, next) => {
  try {
    const data = await AuthService.requestPasswordReset(req.body.identifier || req.body.rollNo || req.body.phone);
    return successResponse(res, `OTP sent to your registered mobile ${data.maskedPhone}`, data);
  } catch (error) {
    if (error.status) return errorResponse(res, error.message, null, error.status);
    next(error);
  }
};

exports.forgotPasswordReset = async (req, res, next) => {
  try {
    const { otp, newPassword } = req.body;
    const data = await AuthService.resetPassword(req.body.identifier || req.body.rollNo || req.body.phone, otp, newPassword);
    return successResponse(res, 'Password updated. Please sign in with your new password.', data);
  } catch (error) {
    if (error.status) return errorResponse(res, error.message, null, error.status);
    next(error);
  }
};
