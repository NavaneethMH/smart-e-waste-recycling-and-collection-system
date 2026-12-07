import React from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin } from "lucide-react";
import { PageHeader } from "./ui";

// Default Bengaluru collection area coordinates (Institution locality: KSIT Bengaluru)
const DEFAULT_CENTER = [12.8797, 77.5457];

const COLLECTION_HUBS = [
  { id: 1, name: "South Bengaluru E-Waste Collection Hub", lat: 12.8797, lng: 77.5457, type: "Collection hub" },
  { id: 2, name: "Jayanagar Partner Refurbishment Center", lat: 12.9250, lng: 77.5938, type: "Refurbishment partner" },
  { id: 3, name: "Electronic City Authorized Recycler", lat: 12.8452, lng: 77.6602, type: "Recycling facility" }
];

const directionsUrl = (hub) =>
  `https://www.openstreetmap.org/directions?route=%3B${hub.lat}%2C${hub.lng}#map=15/${hub.lat}/${hub.lng}`;

export default function CollectionMap() {
  return (
    <div className="view-container">
      <PageHeader
        title="Drop-off points"
        description="Prefer to drop an item off yourself? These facilities accept e-waste in person. A doorstep pickup is still available from any accepted offer."
      />

      <section className="section" aria-labelledby="hub-list-title">
        <div className="section-head">
          <h2 id="hub-list-title" className="section-title">Facilities near you</h2>
        </div>
        <ul className="hub-grid">
          {COLLECTION_HUBS.map((hub) => (
            <li key={hub.id} className="hub-card">
              <MapPin size={20} className="hub-icon" aria-hidden="true" />
              <div>
                <span className="hub-name">{hub.name}</span>
                <span className="hub-type">{hub.type}</span>
                <a className="hub-link" href={directionsUrl(hub)} target="_blank" rel="noopener noreferrer">
                  Get directions<span className="visually-hidden"> to {hub.name} (opens in a new tab)</span>
                </a>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="section" aria-labelledby="hub-map-title">
        <div className="section-head">
          <h2 id="hub-map-title" className="section-title">Map</h2>
        </div>
        <div className="map-wrapper">
          <MapContainer center={DEFAULT_CENTER} zoom={12} scrollWheelZoom={false}>
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {COLLECTION_HUBS.map((hub) => (
              <Marker key={hub.id} position={[hub.lat, hub.lng]} title={hub.name} alt={hub.name}>
                <Popup>
                  <span className="hub-name">{hub.name}</span>
                  <span className="hub-type">{hub.type}</span>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      </section>
    </div>
  );
}
