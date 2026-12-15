import React, { useMemo, useRef, useState } from "react";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { PageHeader } from "./ui";
import { scrollBehavior } from "./motion";

// Default Bengaluru collection area coordinates (Institution locality: KSIT Bengaluru)
const DEFAULT_CENTER = [12.8797, 77.5457];

const COLLECTION_HUBS = [
  { id: 1, name: "South Bengaluru E-Waste Collection Hub", lat: 12.8797, lng: 77.5457, type: "Collection hub" },
  { id: 2, name: "Jayanagar Partner Refurbishment Center", lat: 12.9250, lng: 77.5938, type: "Refurbishment partner" },
  { id: 3, name: "Electronic City Authorized Recycler", lat: 12.8452, lng: 77.6602, type: "Recycling facility" }
];

const directionsUrl = (hub) =>
  `https://www.openstreetmap.org/directions?route=%3B${hub.lat}%2C${hub.lng}#map=15/${hub.lat}/${hub.lng}`;

// Both states come from the same factory so the pin never changes size
const pinIcon = (active) => L.divIcon({
  className: `map-pin ${active ? "is-active" : ""}`,
  html: "<span></span>",
  iconSize: [44, 44],
  iconAnchor: [22, 38],
  popupAnchor: [0, -34],
});

export default function CollectionMap() {
  const [selected, setSelected] = useState(null);
  const [pointed, setPointed] = useState(null);
  const mapRef = useRef(null);
  const frameRef = useRef(null);
  const markers = useRef({});
  const icons = useMemo(() => ({ on: pinIcon(true), off: pinIcon(false) }), []);

  const showOnMap = (hub) => {
    setSelected(hub.id);
    const map = mapRef.current;
    if (!map) return;
    const still = scrollBehavior() === "auto";
    frameRef.current?.scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
    if (still) map.setView([hub.lat, hub.lng], 14, { animate: false });
    else map.flyTo([hub.lat, hub.lng], 14, { duration: 0.8 });
    markers.current[hub.id]?.openPopup();
  };

  return (
    <div className="view-container">
      <PageHeader
        title="Drop-off points"
        description="Prefer to drop an item off yourself? These facilities accept e-waste in person. A doorstep pickup is still available from any accepted offer."
      />

      <div className="drop-off">
        <section className="section" aria-labelledby="hub-list-title">
          <div className="section-head">
            <h2 id="hub-list-title" className="section-title">Facilities near you</h2>
          </div>
          <ul className="hub-grid">
            {COLLECTION_HUBS.map((hub) => (
              <li
                key={hub.id}
                className={`hub-card ${selected === hub.id ? "is-selected" : ""}`}
                onMouseEnter={() => setPointed(hub.id)}
                onMouseLeave={() => setPointed(null)}
              >
                <div>
                  <span className="hub-name">{hub.name}</span>
                  <span className="hub-type">{hub.type}</span>
                  <div className="hub-actions">
                    <button type="button" className="secondary-btn btn-sm" onClick={() => showOnMap(hub)}>
                      Show on map<span className="visually-hidden">: {hub.name}</span>
                    </button>
                    <a className="hub-link" href={directionsUrl(hub)} target="_blank" rel="noopener noreferrer">
                      Get directions<span className="visually-hidden"> to {hub.name} (opens in a new tab)</span>
                    </a>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="section" aria-labelledby="hub-map-title">
          <div className="section-head">
            <h2 id="hub-map-title" className="section-title">Map</h2>
          </div>
          <div className="map-wrapper" ref={frameRef}>
            <MapContainer center={DEFAULT_CENTER} zoom={12} scrollWheelZoom={false} ref={mapRef}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {COLLECTION_HUBS.map((hub) => (
                <Marker
                  key={hub.id}
                  position={[hub.lat, hub.lng]}
                  title={hub.name}
                  alt={hub.name}
                  icon={selected === hub.id || pointed === hub.id ? icons.on : icons.off}
                  eventHandlers={{ click: () => setSelected(hub.id) }}
                  ref={(marker) => { markers.current[hub.id] = marker; }}
                >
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
    </div>
  );
}
