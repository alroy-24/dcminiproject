const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true, minlength: 3, maxlength: 20 },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true },
  avatar: {
    type: String,
    default: function() {
      const colors = ['7c3aed', '3b82f6', '10b981', 'f59e0b', 'ef4444', 'ec4899'];
      return colors[Math.floor(Math.random() * colors.length)];
    },
  },
  createdAt: { type: Date, default: Date.now },
});

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = function(password) {
  return bcrypt.compare(password, this.password);
};

userSchema.methods.toPublic = function() {
  return { id: this._id, username: this.username, email: this.email, avatar: this.avatar };
};

module.exports = mongoose.model('User', userSchema);
