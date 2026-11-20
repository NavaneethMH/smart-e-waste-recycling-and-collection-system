import React from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, Navigation } from "lucide-react";

// Default Bengaluru collection area coordinates (Institution locality: KSIT Bengaluru)
const DEFAULT_CENTER = [12.8797, 77.5457];

const COLLECTION_HUBS = [
  { id: 1, name: "South Bengaluru E-Waste Collection Hub", lat: 12.8797, lng: 77.5457, type: "Authorized Collector Hub" },
  { id: 2, name: "Jayanagar Partner Refurbishment Center", lat: 12.9250, lng: 77.5938, type: "Refurbisher Partner" },
  { id: 3, name: "Electronic City Authorized Recycler", lat: 12.8452, lng: 77.6602, type: "Recycling Facility" }
];

export default function CollectionMap() {
  return (
    <div className="card-container">
      <div className="card-header">
        <h2>E-Waste Collection & Transfer Network</h2>
        <p className="card-desc">
          OpenStreetMap & Leaflet coordination map showing authorized partner facilities and local collector hubs.
        </p>
      </div>

      <div className="map-wrapper">
        <MapContainer
          center={DEFAULT_CENTER}
          zoom={12}
          scrollWheelZoom={false}
          style={{ height: "450px", width: "100%", borderRadius: "8px" }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {COLLECTION_HUBS.map((hub) => (
            <Marker key={hub.id} position={[hub.lat, hub.lng]}>
              <Popup>
                <div className="map-popup">
                  <strong>{hub.name}</strong>
                  <p>{hub.type}</p>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <div className="hub-list">
        <h3>Designated Transfer Locations</h3>
        <div className="hub-grid">
          {COLLECTION_HUBS.map((hub) => (
            <div key={hub.id} className="hub-card">
              <MapPin size={20} className="hub-icon" />
              <div>
                <strong>{hub.name}</strong>
                <span className="hub-type">{hub.type}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
