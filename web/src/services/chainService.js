import { xrplService } from './xrplService';
import { solanaService } from './solanaService';
import { NETWORKS } from '../config/networks';

export const getChainService = (networkId = 'solana') => {
  if (networkId === 'xrpl') {
    return xrplService;
  }
  return solanaService;
};

export const getNetworkConfig = (networkId = 'solana') => {
  return NETWORKS[networkId] || NETWORKS.solana;
};
