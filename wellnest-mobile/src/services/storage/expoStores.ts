import { EncryptedCompanionStore } from './companionStore';
import { EncryptedPlanCache } from './encryptedPlanCache';
import { secureKvBackend } from './secureKvBackend';

export const expoEncryptedPlanCache = new EncryptedPlanCache(secureKvBackend);
export const expoCompanionStore = new EncryptedCompanionStore(secureKvBackend);
