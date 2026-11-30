import { Redirect, useLocalSearchParams } from 'expo-router';

/** Lien `karatou://redeem/CODE` (§4) : ouvre l'écran du code de bourse prérempli. */
export default function RedeemLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return <Redirect href={{ pathname: '/settings/scholarship', params: { code: code ?? '' } }} />;
}
