/**
 * Slows down bots on public endpoints: at most `max` requests per visitor address in `windowMs`.
 * Counts live in memory, so each server instance counts on its own — a brake, not a wall.
 * Keep `max` generous: a whole school can share one address.
 */
const limitPerIp = ({ max, windowMs }) => {
  const seen = new Map();
  return (req, res, next) => {
    const now = Date.now();
    if (seen.size > 5000) for (const [key, entry] of seen) if (entry.until <= now) seen.delete(key);
    const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
    let entry = seen.get(ip);
    if (!entry || entry.until <= now) seen.set(ip, (entry = { count: 0, until: now + windowMs }));
    if (++entry.count > max) return res.status(429).json({ message: 'Too many requests from this network. Please try again in a little while.' });
    next();
  };
};

module.exports = { limitPerIp };
