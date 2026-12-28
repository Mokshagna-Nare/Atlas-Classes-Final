import api from './api';

export const CONTACT_EMAIL = 'contact@atlasclasses.com';

export interface NewEnquiry {
  source: 'contact' | 'institute';
  name: string;
  email: string;
  phone: string;
  message: string;
  institute_name?: string;
  /** Hidden field only bots fill in. */
  website?: string;
}

/** Sends a message to the Atlas team. Throws an Error with words fit to show the visitor. */
export async function sendEnquiry(enquiry: NewEnquiry): Promise<void> {
  try {
    await api.post('/enquiries', enquiry);
  } catch (err: any) {
    const status = err?.response?.status;
    if (status === 400 || status === 429) throw new Error(err.response.data?.message || 'Please check your details and try again.');
    throw new Error(`We couldn’t send your message. Please try again, or email us at ${CONTACT_EMAIL}.`);
  }
}
