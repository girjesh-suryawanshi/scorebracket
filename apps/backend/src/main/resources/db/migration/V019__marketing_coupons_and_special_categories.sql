-- V019: Marketing coupon / promo code system for free platform exploration & entry-fee offers
CREATE TABLE marketing_coupons (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code               VARCHAR(40) NOT NULL UNIQUE,
    title              VARCHAR(160) NOT NULL,
    description        TEXT,
    scope              VARCHAR(24) NOT NULL DEFAULT 'ALL',
    discount_type      VARCHAR(24) NOT NULL DEFAULT 'FREE_100',
    discount_value     BIGINT NOT NULL DEFAULT 100 CHECK (discount_value >= 0),
    max_redemptions    INT CHECK (max_redemptions IS NULL OR max_redemptions > 0),
    used_count         INT NOT NULL DEFAULT 0 CHECK (used_count >= 0),
    valid_from         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at         TIMESTAMPTZ,
    is_active          BOOLEAN NOT NULL DEFAULT TRUE,
    created_by_user_id UUID REFERENCES users (id),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_marketing_coupons_active_code ON marketing_coupons (UPPER(code)) WHERE is_active = TRUE;

CREATE TABLE coupon_redemptions (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    coupon_id             UUID NOT NULL REFERENCES marketing_coupons (id) ON DELETE CASCADE,
    organization_id       UUID REFERENCES organizations (id) ON DELETE CASCADE,
    user_id               UUID REFERENCES users (id),
    domain                VARCHAR(24) NOT NULL,
    reference_id          UUID,
    original_amount_minor BIGINT NOT NULL CHECK (original_amount_minor >= 0),
    discount_amount_minor BIGINT NOT NULL CHECK (discount_amount_minor >= 0),
    final_amount_minor    BIGINT NOT NULL CHECK (final_amount_minor >= 0),
    redeemed_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_coupon_redemptions_coupon ON coupon_redemptions (coupon_id, redeemed_at DESC);
