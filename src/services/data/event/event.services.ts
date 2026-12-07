import type { IEventResponse } from "../../../models/data/event/event.response";
import { mockApi } from "../../mock/mock.db";

/**
 * Homecoming events. Mocked until the API exists; the real call will be
 * `requests.get("events").then((res) => res.data)`.
 */
const EventServices = {
  getAll: (): Promise<IEventResponse[]> => mockApi.events.getAll(),
};

export default EventServices;
