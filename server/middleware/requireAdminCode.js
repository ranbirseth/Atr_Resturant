const { timingSafeEqual } = require('crypto');

module.exports = function requireAdminCode(req, res, next) {
    const expectedCode = process.env.ADMIN_SECRET_CODE;
    if (!expectedCode) {
        return res.status(500).json({ message: 'Server admin authentication is not configured' });
    }

    const suppliedCode = req.get('X-Admin-Code');
    if (typeof suppliedCode !== 'string') {
        return res.status(401).json({ message: 'Admin code is required' });
    }

    const expectedBuffer = Buffer.from(expectedCode);
    const suppliedBuffer = Buffer.from(suppliedCode);
    if (
        expectedBuffer.length !== suppliedBuffer.length ||
        !timingSafeEqual(expectedBuffer, suppliedBuffer)
    ) {
        return res.status(401).json({ message: 'Invalid admin code' });
    }

    return next();
};
