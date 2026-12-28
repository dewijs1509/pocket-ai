import React, {useCallback, useRef} from 'react';
import {TouchableOpacity, type HostInstance} from 'react-native';
import {DrawerNavigationProp} from '@react-navigation/drawer';
import {useFocusEffect, useNavigation} from '@react-navigation/native';

import {styles} from './styles';
import {claimPlusReturnFocus, releasePlusReturnFocus} from './plusReturnFocus';
import {MenuIcon} from '../../assets/icons';
import {useTheme} from '../../hooks';
import {POCKET_ROUTES} from '../../navigation/pocketRoutes';

export const HeaderLeft: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<DrawerNavigationProp<any>>();
  const buttonRef = useRef<HostInstance>(null);

  useFocusEffect(
    useCallback(() => {
      const node = buttonRef.current;
      claimPlusReturnFocus(node);
      return () => releasePlusReturnFocus(node);
    }, []),
  );

  return (
    <TouchableOpacity
      ref={buttonRef}
      style={[styles.menuIcon]}
      testID="menu-button"
      accessibilityLabel="Open drawer"
      onPress={() => {
        if (typeof (navigation as any).openDrawer === 'function') {
          navigation.openDrawer();
        } else {
          (navigation as any).navigate(POCKET_ROUTES.CHAT_SESSIONS);
        }
      }}>
      <MenuIcon stroke={theme.colors.primary} />
    </TouchableOpacity>
  );
};
