import crypto from 'node:crypto';

export interface RegisterUserPayload {
  first_name: string;
  last_name: string;
  dob: string;
  phone: string;
  email: string;
  password: string;
  address: {
    street: string;
    city: string;
    state: string;
    country: string;
    postal_code: string;
  };
}

// Builds a fresh user payload so auth tests do not touch or lock shared demo accounts (3 failed logins = HTTP 423).
export function createTestUser(prefix = 'qa-auto'): RegisterUserPayload {
  const suffix = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

  return {
    first_name: 'Elena',
    last_name: 'Vargas',
    dob: '1994-06-15',
    phone: '5550192834',
    email: `${prefix}.${suffix}@example.com`,
    // Meets Toolshop password policy: 8+ chars, uppercase, lowercase, digit, special char
    password: `Toolshop!${crypto.randomBytes(4).toString('hex')}9`,
    address: {
      street: '742 Evergreen Terrace',
      city: 'Denver',
      state: 'Colorado',
      country: 'US',
      postal_code: '80202',
    },
  };
}
