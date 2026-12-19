import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { publicContactApi } from '../../api/endpoints';

const PublicRestaurantContext = createContext({ contact: null, loading: true, unavailable: false });

export function PublicRestaurantProvider({ children }) {
  const [contact, setContact] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const initialMetadata = useRef(null);

  useEffect(() => {
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const pageDescription = document.querySelector('meta[name="description"]');
    const socialTitle = document.querySelector('meta[property="og:title"]');
    const socialDescription = document.querySelector('meta[property="og:description"]');
    initialMetadata.current = {
      title: document.title,
      themeColor: themeColor?.content,
      pageDescription: pageDescription?.content,
      socialTitle: socialTitle?.content,
      socialDescription: socialDescription?.content,
    };

    return () => {
      const initial = initialMetadata.current;
      if (!initial) return;
      document.title = initial.title;
      if (themeColor && initial.themeColor) themeColor.content = initial.themeColor;
      if (pageDescription && initial.pageDescription) pageDescription.content = initial.pageDescription;
      if (socialTitle && initial.socialTitle) socialTitle.content = initial.socialTitle;
      if (socialDescription && initial.socialDescription) socialDescription.content = initial.socialDescription;
    };
  }, []);

  useEffect(() => {
    const name = contact?.name || 'Ceylon Spice';
    const tagline = contact?.tagline || 'Island flavours, thoughtful cooking, and a table made for good company.';
    document.title = `${name} | Kitchen & Grill`;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const pageDescription = document.querySelector('meta[name="description"]');
    const socialTitle = document.querySelector('meta[property="og:title"]');
    const socialDescription = document.querySelector('meta[property="og:description"]');
    if (themeColor) themeColor.content = '#fff8f0';
    if (pageDescription) pageDescription.content = `${name}. ${tagline}`;
    if (socialTitle) socialTitle.content = `${name} | Kitchen & Grill`;
    if (socialDescription) socialDescription.content = tagline;
  }, [contact?.name, contact?.tagline]);

  useEffect(() => {
    let active = true;
    publicContactApi.get().then((response) => {
      if (active) setContact(response?.data || null);
    }).catch(() => {
      if (active) setUnavailable(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const value = useMemo(() => ({ contact, loading, unavailable }), [contact, loading, unavailable]);
  return <PublicRestaurantContext.Provider value={value}>{children}</PublicRestaurantContext.Provider>;
}

export function usePublicRestaurant() {
  return useContext(PublicRestaurantContext);
}
