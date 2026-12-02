/**
 * constants.js
 * Central domain constants, role definitions, school lists,
 * facility media paths, and default facility metadata.
 */

export const USER_ROLES = Object.freeze({
  STUDENT: 'School Representative / Student',
  COORDINATOR: 'School Head / Coordinator',
  ADMIN: 'LGU Admin / Hall Manager',
});

export const RESERVATION_STATUS = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
});

export const HALL_IMAGE_PATH = '/src/assets/images/bulan_multipurpose_hall_1796105000073.jpg';

export const BULAN_SCHOOLS = [
  'Bulan National High School',
  'Bulan South Central School',
  'Bulan North Central School',
  'Bulan Vocational High School',
  'Gate National High School',
  'San Francisco National High School',
  'Alcoba National High School',
  'Cadandanan National High School',
  'J.P. Laurel National High School',
  'Sorsogon State University - Bulan Campus',
];

export const EQUIPMENT_OPTIONS = [
  'Stage',
  'Sound System',
  'Chairs',
  'Tables',
  'Podium / Lectern',
];

export const DEFAULT_FACILITIES_DATA = {
  hallName: 'Bulan Community Multi-Purpose Hall',
  location: 'Municipality of Bulan, Sorsogon',
  capacityNote: 'Up to 500 guests · Subject to LGU event setup',
  operatingHours: '07:00 AM – 09:00 PM Daily',
  lastUpdatedNote: 'Official LGU Venue Inventory',
  items: [
    {
      id: 'fac-stage',
      name: 'Main Elevated Stage',
      availability: 'Built-in Stage Area',
      description: 'Ideal for school programs, assemblies, and recognition rites.',
    },
    {
      id: 'fac-sound',
      name: 'Sound & PA System',
      availability: 'Mixer, Speakers & Mics',
      description: 'Audio setup available upon LGU reservation clearance.',
    },
    {
      id: 'fac-chairs',
      name: 'Event Seating',
      availability: 'Stackable Monoblock Chairs',
      description: 'Flexible floor seating for seminars and student gatherings.',
    },
    {
      id: 'fac-tables',
      name: 'Tables & Podium',
      availability: 'Folding Tables & Lectern',
      description: 'Supports registration desks, panels, and program speakers.',
    },
    {
      id: 'fac-ventilation',
      name: 'Lighting & Ventilation',
      availability: 'High-Bay Lights & Fans',
      description: 'Covered civic hall suited for daytime and evening events.',
    },
    {
      id: 'fac-utilities',
      name: 'Restrooms & Staging',
      availability: 'Backstage & Comfort Rooms',
      description: 'Accessible public restrooms and backstage preparation space.',
    },
  ],
};
