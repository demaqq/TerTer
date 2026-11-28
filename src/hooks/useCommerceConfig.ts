import { useEffect, useState } from 'react';
import type { RankDefinition } from '../types';
import { apiFetch } from '../utils/apiClient';

export interface DeliveryZoneOption {
  id: string;
  name: string;
  eta: string;
  feeETB: number;
  expressAvailable?: boolean;
}

export interface PublicCommerceConfig {
  freeDeliveryThresholdETB: number;
  standardDeliveryFeeETB: number;
  loyaltyRate: number;
  rateSummary: {
    platformFeePercent: number;
    affiliatePoolPercent: number;
    sellerProceedsPercent: number;
    directTierPercent: number;
    tier2Percent: number;
  };
  ranks: RankDefinition[];
  addisSubcities: DeliveryZoneOption[];
  regionalCities: DeliveryZoneOption[];
}

const EMPTY_CONFIG: PublicCommerceConfig = {
  freeDeliveryThresholdETB: 0,
  standardDeliveryFeeETB: 0,
  loyaltyRate: 0,
  rateSummary: {
    platformFeePercent: 0,
    affiliatePoolPercent: 0,
    sellerProceedsPercent: 0,
    directTierPercent: 0,
    tier2Percent: 0,
  },
  ranks: [],
  addisSubcities: [],
  regionalCities: [],
};

let cachedConfig: PublicCommerceConfig | null = null;
let inflightPromise: Promise<PublicCommerceConfig> | null = null;
const configListeners = new Set<() => void>();

function notifyListeners() {
  configListeners.forEach(listener => listener());
}

export async function loadPublicCommerceConfig(forceRefresh = false): Promise<PublicCommerceConfig> {
  if (cachedConfig && !forceRefresh) {
    return cachedConfig;
  }
  if (inflightPromise && !forceRefresh) {
    return inflightPromise;
  }

  inflightPromise = apiFetch<PublicCommerceConfig>('/api/commerce/config')
    .then(data => {
      cachedConfig = data;
      notifyListeners();
      return data;
    })
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}

export function useCommerceConfig(): {
  config: PublicCommerceConfig;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
} {
  const [config, setConfig] = useState<PublicCommerceConfig>(cachedConfig ?? EMPTY_CONFIG);
  const [loading, setLoading] = useState<boolean>(!cachedConfig);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const sync = () => {
      if (active && cachedConfig) {
        setConfig(cachedConfig);
        setLoading(false);
      }
    };
    configListeners.add(sync);

    if (!cachedConfig) {
      setLoading(true);
      loadPublicCommerceConfig()
        .then(data => {
          if (active) {
            setConfig(data);
            setError(null);
            setLoading(false);
          }
        })
        .catch(err => {
          if (active) {
            setError(err instanceof Error ? err.message : 'Unable to load platform configuration.');
            setLoading(false);
          }
        });
    }

    return () => {
      active = false;
      configListeners.delete(sync);
    };
  }, []);

  const refresh = async () => {
    setLoading(true);
    try {
      const data = await loadPublicCommerceConfig(true);
      setConfig(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh configuration.');
    } finally {
      setLoading(false);
    }
  };

  return { config, loading, error, refresh };
}
