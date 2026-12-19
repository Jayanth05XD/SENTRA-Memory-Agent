import { api } from "./api";

export interface EmergencyContact {
  id: number;
  name: string;
  phone: string;
  telegram_chat_id: string | null;
  is_active: boolean;
}

export interface ContactInput {
  name: string;
  phone: string;
  telegram_chat_id?: string | null;
}

export async function getContacts(): Promise<EmergencyContact[]> {
  const response = await api.get<EmergencyContact[]>("/contacts");
  return response.data;
}

export async function addContact(
  contact: ContactInput
): Promise<EmergencyContact> {
  const response = await api.post<EmergencyContact>("/contacts", contact);
  return response.data;
}

export async function updateContact(
  id: number,
  contact: ContactInput & { is_active: boolean }
): Promise<EmergencyContact> {
  const response = await api.put<EmergencyContact>(`/contacts/${id}`, contact);
  return response.data;
}

export async function deleteContact(id: number): Promise<void> {
  await api.delete(`/contacts/${id}`);
}
