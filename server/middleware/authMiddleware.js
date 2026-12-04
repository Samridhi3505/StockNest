
const INACTIVITY_LIMIT = 15 * 60 * 1000; // 15 minutes

function requireAuth(req, res, next) {
  if (!req.session?.user) {
    return res.status(401).json({
      success: false,
      message: "Please sign in to continue."
    });
  }

  const now = Date.now();
  const lastActivity = req.session.lastActivity;

  // Check inactivity timeout
  if (
    typeof lastActivity === "number" &&
    now - lastActivity >= INACTIVITY_LIMIT
  ) {
    return req.session.destroy((error) => {
      if (error) {
        return next(error);
      }

      res.clearCookie("warehouse.sid");

      return res.status(401).json({
        success: false,
        message: "Session expired due to inactivity. Please sign in again."
      });
    });
  }

  // Update last activity and save session
  req.session.lastActivity = now;

  req.session.save((error) => {
    if (error) {
      return next(error);
    }

    next();
  });
}

// Prevent temporary-password users from accessing normal APIs
function requirePasswordChanged(req, res, next) {
  if (req.session?.user?.mustChangePassword) {
    return res.status(403).json({
      success: false,
      message: "Please change your temporary password before continuing."
    });
  }

  next();
}

module.exports = {
  requireAuth,
  requirePasswordChanged
};
