require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

require('./jobs/expireBookings');

const app = express();
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: process.env.CLIENT_URL || '*', credentials: true }));
app.use(morgan('dev'));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/farms', require('./routes/farm.routes'));
app.use('/api/bookings', require('./routes/booking.routes'));
app.use('/api/journeys', require('./routes/journey.routes'));
app.use('/api/payments', require('./routes/payment.routes'));

app.listen(process.env.PORT || 5000, () => console.log('Farm2hand Backend running on port', process.env.PORT || 5000));