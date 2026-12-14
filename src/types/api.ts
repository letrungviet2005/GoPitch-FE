export interface UserInformation {
  fullName?: string;
  phoneNumber?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
}

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  point?: number;
  streakCount?: number;
  userInformation?: UserInformation;
}

export interface UpdateProfileRequest {
  fullName?: string;
  phoneNumber?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
}

export interface PlacedDTO {
  id: number;
  pitchName: string;
  startTime: string;
  endTime: string;
  price: number;
}

export interface BillResponseDTO {
  id: number;
  price: number;
  createdAt: string;
  orderCode?: number;
  status?: boolean;
  customerName?: string;
  clubName: string;
  clubAddress: string;
  slots: PlacedDTO[];
}

export interface CommentResponseDTO {
  id: number;
  content: string;
  rate: number;
  userId: number;
  userName: string;
  createdAt: string;
}

export interface CreateCommentRequest {
  content: string;
  rate: number;
  clubId: number;
}

export interface CalendarSlot {
  id: number;
  active: boolean;
  price: number;
  startTime: string;
  endTime: string;
  held?: boolean;
  booked?: boolean;
  locked?: boolean;
  status?: "AVAILABLE" | "HELD" | "BOOKED" | "LOCKED" | string;
}

export interface PitchPrice {
  id?: number;
  name: string;
  price: number;
  timeStart: string;
  timeEnd: string;
  pitchId: number | string;
}

export interface Pitch {
  id: number;
  name: string;
  active?: boolean;
  calendars?: CalendarSlot[];
}

export interface ClubDetail {
  latitude?: number;
  longitude?: number;
  distance?: number;
  id: number;
  name: string;
  description?: string;
  address: string;
  phoneNumber?: string;
  timeStart?: string;
  timeEnd?: string;
  imageAvatar?: string;
  rating?: number;
  pitchPrices?: PitchPrice[];
  pitches?: Pitch[];
  imageClubs?: { imageUrl: string }[];
  seedKey?: string;
  sport?: string;
  city?: string;
  area?: string;
  sourceUrl?: string;
  secondSourceUrl?: string;
  checkedOn?: string;
  notes?: string;
  listingType?: "BOOKABLE" | "DIRECTORY" | string;
  demoData?: boolean;
  ownerVerified?: boolean;
  approvalStatus?: "DRAFT" | "PENDING_REVIEW" | "APPROVED" | "REJECTED" | string;
  publishedVersion?: number;
  pendingRevisionStatus?: string;
  rejectionReason?: string;
  publicHoursReference?: string | null;
  publicHoursStatus?: "reference" | "conflict" | "verify_with_owner" | "unknown" | string | null;
  hoursSourceUrl?: string | null;
  galleryReferenceUrl?: string | null;
  candidatePhotoUrl?: string | null;
  photoPublicationStatus?: string | null;
  venueDetailsReference?: string | null;
  bookingSetupStatus?: string | null;
}

export interface BookingSlot {
  calendarId?: number;
  slotKey: string;
  pitchId: number;
  pitchName: string;
  time: string;
  date: string;
  price: number;
}

export interface PaymentLinkResponse {
  checkoutUrl?: string;
  orderCode?: number | string;
  paymentLinkId?: string;
  qrCode?: string;
  accountName?: string;
  accountNumber?: string;
  bin?: string;
  state?: string;
  amount?: number;
  expiresAt?: string;
}

export interface MyPaymentOrder {
  orderCode: number;
  amount: number;
  state: string;
  rawState?: string;
  createdAt?: string;
  expiresAt?: string;
  billId?: number | null;
  checkoutUrl?: string | null;
  qrCode?: string | null;
  accountName?: string | null;
  accountNumber?: string | null;
  bin?: string | null;
  paymentLinkId?: string | null;
  refundReference?: string | null;
  refundedAt?: string | null;
  canContinuePayment?: boolean;
  clubId?: number | null;
  clubName?: string | null;
  clubAddress?: string | null;
  clubSport?: string | null;
  clubImageAvatar?: string | null;
  demoData?: boolean;
  pitchId?: number | null;
  pitchName?: string | null;
  date?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  slotCount?: number;
}

export interface LoginResponse {
  accessToken: string;
  user?: {
    id: number;
    name: string;
    email: string;
    role?: { name: string };
  };
}
