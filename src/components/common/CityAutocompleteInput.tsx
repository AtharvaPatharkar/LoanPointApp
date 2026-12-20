import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ViewStyle } from 'react-native';
import { UppercaseTextInput as TextInput } from './UppercaseTextInput';
import { cityLocationService } from '../../services/cityLocationService';

interface CityAutocompleteInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  style?: ViewStyle | any;
  maxSuggestions?: number;
}

const EXTRA_MAHARASHTRA_DISTRICTS = [
  'AHILYANAGAR, MAHARASHTRA',
  'CHHATRAPATI SAMBHAJINAGAR, MAHARASHTRA',
  'DHARASHIV, MAHARASHTRA',
];

export const CityAutocompleteInput: React.FC<CityAutocompleteInputProps> = ({
  value,
  onChangeText,
  placeholder = 'Type city / district name',
  style,
  maxSuggestions = 8,
}) => {
  const [allCities, setAllCities] = useState<string[]>(EXTRA_MAHARASHTRA_DISTRICTS);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    let mounted = true;
    cityLocationService
      .fetchCitiesData()
      .then((cities) => {
        if (!mounted || !Array.isArray(cities)) return;
        const list: string[] = [...EXTRA_MAHARASHTRA_DISTRICTS];
        cities.forEach((item) => {
          const formatted = `${String(item.city).toUpperCase()}, ${String(item.state).toUpperCase()}`;
          if (!list.includes(formatted)) list.push(formatted);
        });
        setAllCities(list);
      })
      .catch(() => {
        // fallback to extra districts
      });
    return () => {
      mounted = false;
    };
  }, []);

  const suggestions = useMemo(() => {
    const q = (value || '').trim().toUpperCase();
    if (!q || !focused) return [];
    return allCities.filter((c) => c.includes(q)).slice(0, maxSuggestions);
  }, [value, focused, allCities, maxSuggestions]);

  return (
    <View>
      <TextInput
        style={style || styles.input}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 180)}
        placeholder={placeholder}
        placeholderTextColor="#94a3b8"
      />
      {suggestions.length > 0 && (
        <View style={styles.dropdown}>
          {suggestions.map((item) => (
            <TouchableOpacity
              key={item}
              style={styles.item}
              onPress={() => {
                onChangeText(item);
                setFocused(false);
              }}
            >
              <Text style={styles.itemText}>{item}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
  },
  dropdown: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    marginTop: 4,
    maxHeight: 200,
    overflow: 'hidden',
  },
  item: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  itemText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
  },
});
