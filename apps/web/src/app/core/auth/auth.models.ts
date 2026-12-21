export interface OrganizationDto {
  id: string;
  name: string;
  slug: string;
  orgType: string;
  country: string;
  timezone: string;
  defaultLocale?: string;
  brandColor?: string;
  contactEmail: string | null;
  contactPhone: string | null;
  logoAssetId: string | null;
  onboardingCompletedAt: string | null;
  status: string;
}

export interface AuthMeResponse {
  userId: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
  platformAdmin: boolean;
  activeOrganization: OrganizationDto | null;
  roleCode: string | null;
  permissions: string[];
}

export interface RegisterOrganizationPayload {
  organizationName: string;
  administratorName: string;
  email: string;
  password: string;
  country: string;
  phone: string;
  acceptTerms: boolean;
}

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface AuthActionResponse {
  status: string;
  message: string;
  devToken?: string | null;
}

export interface OnboardingPayload {
  orgType: string;
  timezone: string;
  contactEmail: string;
  contactPhone: string;
}
