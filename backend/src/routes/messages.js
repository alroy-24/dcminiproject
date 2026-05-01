const express = require('express');
const Message = require('../models/Message');
const auth = require('../middleware/auth');

const router = express.Router();

router.get('/:room', auth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 0;
    const limit = 60;

    const messages = await Message.find({ room: req.params.room })
      .sort({ timestamp: -1 })
      .skip(page * limit)
      .limit(limit)
      .populate('sender', 'username avatar')
      .lean();

    res.json(messages.reverse());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
