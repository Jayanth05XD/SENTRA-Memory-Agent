import { api } from "./api";

export interface AlertLocation {
  lat: number;
  lon: number;
}

export interface AlertResponse {
  id: string;
  delivered: number;
  contacts: number;
  dry_run: boolean;
}

export interface StopAlertResponse {
  told: number;
  delivered: number;
}

export async function createSOSAlert(
  id: string,
  name: string,
  location: AlertLocation | null
): Promise<AlertResponse> {
  const response = await api.post<AlertResponse>("/alerts", {
    id,
    name,
    trigger: "sos",
    location,
  });

  return response.data;
}

export async function updateSOSLocation(
  alertId: string,
  location: AlertLocation
): Promise<void> {
  await api.post(`/alerts/${encodeURIComponent(alertId)}/location`, location);
}

export async function stopSOSAlert(
  alertId: string
): Promise<StopAlertResponse> {
  const response = await api.post<StopAlertResponse>(
    `/alerts/${encodeURIComponent(alertId)}/stop`
  );

  return response.data;
}
