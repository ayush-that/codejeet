import { createAdsCache } from "@/lib/ads-cache";
import { listLiveSponsors } from "@/lib/ads-repository";
import { getDatabasePool } from "@/lib/database";

export const getLiveSponsors = createAdsCache(() => listLiveSponsors(getDatabasePool()));
