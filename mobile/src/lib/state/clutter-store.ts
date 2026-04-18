import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Listing, Bid, UserProfile, ChatMessage } from "@/lib/types";
import { seedListings, currentUser } from "@/lib/mockData";
import { formatBidderName } from "@/lib/format";

interface ClutterStore {
  _hasHydrated: boolean;
  onboardedAt: number | null;
  profileSetupComplete: boolean;
  user: UserProfile;
  listings: Listing[];
  chats: ChatMessage[];
  searchRadius: number;
  notificationsEnabled: boolean;

  setHasHydrated: (v: boolean) => void;
  completeOnboarding: () => void;
  setProfileSetupComplete: (v: boolean) => void;
  setUserName: (name: string) => void;
  setUserPhone: (phone: string) => void;
  setAddress: (address: string) => void;
  setAvatar: (uri: string) => void;
  setSearchRadius: (miles: number) => void;
  setNotificationsEnabled: (enabled: boolean) => void;

  addListing: (l: Listing) => void;
  placeBid: (listingId: string, amount: number) => void;
  markWinnerPaid: (listingId: string) => void;
  confirmBuyer: (listingId: string) => void;
  confirmSeller: (listingId: string) => void;

  sendMessage: (listingId: string, text: string) => void;
  receiveMessage: (listingId: string, text: string) => void;

  resetDemo: () => void;
}

export const useClutterStore = create<ClutterStore>()(
  persist(
    (set, get) => ({
      _hasHydrated: false,
      onboardedAt: null,
      profileSetupComplete: false,
      user: currentUser,
      listings: seedListings,
      chats: [],
      searchRadius: 15,
      notificationsEnabled: true,

      setHasHydrated: (v) => set({ _hasHydrated: v }),
      completeOnboarding: () => set({ onboardedAt: Date.now() }),
      setProfileSetupComplete: (v) => set({ profileSetupComplete: v }),
      setUserName: (name) => set({ user: { ...get().user, name } }),
      setUserPhone: (phone) => set({ user: { ...get().user, phone } }),
      setAddress: (address) => set({ user: { ...get().user, address } }),
      setAvatar: (uri) => set({ user: { ...get().user, avatar: uri } }),
      setSearchRadius: (miles) => set({ searchRadius: miles }),
      setNotificationsEnabled: (enabled) => set({ notificationsEnabled: enabled }),

      addListing: (l) => set({ listings: [l, ...get().listings] }),

      placeBid: (listingId, amount) => {
        const me = get().user;
        const newBid: Bid = {
          id: `bid-${Date.now()}`,
          bidderId: me.id,
          bidderName: formatBidderName(me.name),
          bidderRating: me.rating,
          amount,
          placedAt: Date.now(),
        };
        set({
          listings: get().listings.map((l) =>
            l.id === listingId
              ? { ...l, currentBid: amount, bids: [newBid, ...l.bids] }
              : l
          ),
        });
      },

      markWinnerPaid: (listingId) => {
        set({
          listings: get().listings.map((l) =>
            l.id === listingId ? { ...l, status: "paid" as const } : l
          ),
        });
      },

      confirmBuyer: (listingId) => {
        const listings = get().listings.map((l) => {
          if (l.id !== listingId) return l;
          const buyerConfirmed = true;
          const status = l.sellerConfirmed ? ("completed" as const) : l.status;
          return { ...l, buyerConfirmed, status };
        });
        set({ listings });
      },

      confirmSeller: (listingId) => {
        const listings = get().listings.map((l) => {
          if (l.id !== listingId) return l;
          const sellerConfirmed = true;
          const status = l.buyerConfirmed ? ("completed" as const) : l.status;
          return { ...l, sellerConfirmed, status };
        });
        set({ listings });

        const listing = listings.find((l) => l.id === listingId);
        if (listing && listing.status === "completed") {
          const payout = Math.round(listing.currentBid * 0.9 * 100) / 100;
          const me = get().user;
          set({
            user: {
              ...me,
              balance: me.balance + payout,
              pendingBalance: Math.max(0, me.pendingBalance - listing.currentBid),
              completedDeals: me.completedDeals + 1,
            },
          });
        }
      },

      sendMessage: (listingId, text) => {
        const msg: ChatMessage = {
          id: `msg-${Date.now()}`,
          listingId,
          fromMe: true,
          text,
          sentAt: Date.now(),
        };
        set({ chats: [...get().chats, msg] });
      },

      receiveMessage: (listingId, text) => {
        const msg: ChatMessage = {
          id: `msg-${Date.now()}-them`,
          listingId,
          fromMe: false,
          text,
          sentAt: Date.now(),
        };
        set({ chats: [...get().chats, msg] });
      },

      resetDemo: () =>
        set({
          onboardedAt: null,
          user: currentUser,
          listings: seedListings,
          chats: [],
        }),
    }),
    {
      name: "clutter-sale-v1",
      storage: createJSONStorage(() => AsyncStorage),
      // Exclude _hasHydrated from persistence — it's always false on startup
      partialize: (state) => ({
        onboardedAt: state.onboardedAt,
        profileSetupComplete: state.profileSetupComplete,
        user: state.user,
        listings: state.listings,
        chats: state.chats,
        searchRadius: state.searchRadius,
        notificationsEnabled: state.notificationsEnabled,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
