export type Condition = "new" | "good" | "used" | "fair";

export type PickupType = "porch" | "store" | "publicSpot";

export type Category =
  | "furniture"
  | "electronics"
  | "clothes"
  | "tools"
  | "kitchen"
  | "toys"
  | "sports"
  | "books"
  | "other";

export interface Bid {
  id: string;
  bidderId: string;
  bidderName: string;
  bidderRating: number;
  amount: number;
  placedAt: number;
}

export type ListingStatus = "live" | "ended" | "paid" | "completed" | "disputed" | "no_show" | "no_show_pending";

export interface Listing {
  id: string;
  title: string;
  description: string;
  photos: string[];
  condition: Condition;
  category: Category;
  pickupType: PickupType;
  pickupAddress: string;
  distanceMiles: number;
  lat: number;
  lng: number;
  sellerId: string;
  sellerName: string;
  sellerRating: number;
  minBid: number;
  currentBid: number;
  bids: Bid[];
  createdAt: number;
  endsAt: number;
  status: ListingStatus;
  winnerId?: string;
  buyerConfirmed?: boolean;
  sellerConfirmed?: boolean;
}

export interface ChatMessage {
  id: string;
  listingId: string;
  fromMe: boolean;
  text: string;
  sentAt: number;
}

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  address?: string;
  avatar?: string;
  rating: number;
  completedDeals: number;
  zipcode: string;
  joinedAt: number;
  balance: number;
  pendingBalance: number;
}
