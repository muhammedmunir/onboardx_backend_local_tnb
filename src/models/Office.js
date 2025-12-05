const mongoose = require('mongoose');

const OfficeSchema = new mongoose.Schema({
  work_place: { type: String, required: true, unique: true }, // office name/identifier
  map_url: { type: String },
  address: { type: String }, // added address field
  city: { type: String }, // added city field
  lat: { type: Number, required: true }, // added latitude field
  lng: { type: Number, required: true }, // added longitude field
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
});

OfficeSchema.index({ work_place: 1 });
OfficeSchema.index({ lat: 1, lng: 1 }); // for geospatial queries

module.exports = mongoose.model('Office', OfficeSchema);