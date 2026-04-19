import type { Listing, Bid, Condition, Category, PickupType, ListingStatus } from "@/lib/types";
import { formatBidderName } from "@/lib/format";

export type BackendBid = {
  id: string;
  listingId: string;
  bidderId: string;
  bidder: { id: string; name: string; rating: number };
  amount: number;
  placedAt: string;
};

export type BackendListing = {
  id: string;
  title: string;
  description: string;
  photos: string;
  condition: string;
  category: string;
  pickupType: string;
  pickupAddress: string;
  lat: number | null;
  lng: number | null;
  sellerId: string;
  seller: { id: string; name: string; rating: number; completedDeals: number };
  minBid: number;
  currentBid: number | null;
  status: string;
  endsAt: string;
  createdAt: string;
  winnerId: string | null;
  buyerConfirmed: boolean;
  sellerConfirmed: boolean;
  bids?: BackendBid[];
  _count?: { bids: number };
};

export function transformBid(bb: BackendBid): Bid {
  return {
    id: bb.id,
    bidderId: bb.bidderId,
    bidderName: formatBidderName(bb.bidder.name),
    bidderRating: bb.bidder.rating,
    amount: bb.amount,
    placedAt: new Date(bb.placedAt).getTime(),
  };
}

export function transformListing(bl: BackendListing): Listing {
  let photos: string[] = [];
  try {
    photos = JSON.parse(bl.photos || "[]");
  } catch {
    photos = [];
  }

  return {
    id: bl.id,
    title: bl.title,
    description: bl.description,
    photos,
    condition: bl.condition as Condition,
    category: bl.category as Category,
    pickupType: bl.pickupType as PickupType,
    pickupAddress: bl.pickupAddress ?? "",
    distanceMiles: 0,
    lat: bl.lat ?? 0,
    lng: bl.lng ?? 0,
    sellerId: bl.sellerId,
    sellerName: bl.seller.name,
    sellerRating: bl.seller.rating,
    minBid: bl.minBid,
    currentBid: bl.currentBid ?? bl.minBid,
    bids: (bl.bids ?? []).map(transformBid),
    createdAt: new Date(bl.createdAt).getTime(),
    endsAt: new Date(bl.endsAt).getTime(),
    status: bl.status as ListingStatus,
    winnerId: bl.winnerId ?? undefined,
    buyerConfirmed: bl.buyerConfirmed,
    sellerConfirmed: bl.sellerConfirmed,
  };
}
