const jwt = require('jsonwebtoken');

/**
 * Optional auth — sets req.user if a valid token is present, but never rejects.
 * Use this for endpoints that return personalised data when authenticated
 * but still work for unauthenticated/guest requests.
 */
const optionalAuth = (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = { id: decoded.id, email: decoded.email };
    } catch (_) {
      // Invalid token — treat as unauthenticated
    }
  }
  next();
};

module.exports = optionalAuth;
