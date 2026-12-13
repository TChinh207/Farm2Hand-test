const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/db');
const { requireAuth } = require('../middlewares/auth');

router.post('/register', async (req, res) => {
  try {
    const { email, password, fullName, phone, role } = req.body;
    if (!email || !password || !fullName) return res.status(400).json({ message: 'Thiếu thông tin bắt buộc' });
    if (await prisma.user.findUnique({ where: { email } })) return res.status(400).json({ message: 'Email đã tồn tại' });
    const user = await prisma.user.create({
      data: { email, passwordHash: await bcrypt.hash(password, 10), fullName, phone, role: role === 'FARMER' ? 'FARMER' : 'GUEST' },
      select: { id: true, email: true, fullName: true, phone: true, role: true },
    });
    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ user, token });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

router.post('/login', async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { email: req.body.email } });
    if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) return res.status(401).json({ message: 'Sai tài khoản hoặc mật khẩu' });
    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    const { passwordHash, ...safeUser } = user;
    res.json({ user: safeUser, token });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

router.get('/me', requireAuth, async (req, res) => {
  res.json(await prisma.user.findUnique({ where: { id: req.user.id }, select: { id: true, email: true, fullName: true, phone: true, role: true, avatarUrl: true } }));
});

module.exports = router;