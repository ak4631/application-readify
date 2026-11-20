import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Text from '../components/BrandText';
import ScreenHeader from '../components/ScreenHeader';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../lib/supabase';
type Ticket = {
  id: string;
  subject: string;
  status: string;
  response: string | null;
};
export default function HelpSupportScreen() {
  const { colors } = useTheme();
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refresh, setRefresh] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      supabase
        .from('customer_support_tickets')
        .select('id,subject,status,response')
        .order('created_at', { ascending: false })
        .limit(50)
        .then(({ data, error: loadError }) => {
          if (!active) return;
          if (loadError) setError('Could not load your tickets. Try again.');
          else {
            setTickets(data ?? []);
            setError('');
          }
        });
      return () => {
        active = false;
      };
    // Refresh after submission or an explicit request for new replies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [refresh]),
  );
  const input = {
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    backgroundColor: colors.surface,
    padding: 14,
    borderRadius: 8,
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title="Help & Support" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 20, gap: 16 }}
      >
        <Text style={{ color: colors.text, fontWeight: '700' }}>
          Need assistance?
        </Text>
        <Text style={{ color: colors.subText }}>
          Tell us about your booking, payment or account issue. Include your
          booking reference so our team can help.
        </Text>
        <TextInput
          accessibilityLabel="Support subject"
          placeholder="Subject"
          placeholderTextColor={colors.placeholder}
          value={subject}
          onChangeText={setSubject}
          maxLength={150}
          style={input}
        />
        <TextInput
          accessibilityLabel="Support message"
          placeholder="How can we help?"
          placeholderTextColor={colors.placeholder}
          value={message}
          onChangeText={setMessage}
          maxLength={5000}
          multiline
          style={[input, { minHeight: 130, textAlignVertical: 'top' }]}
        />
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>
            {error}
          </Text>
        )}
        {!!notice && <Text style={{ color: colors.text }}>{notice}</Text>}
        <TouchableOpacity
          disabled={
            busy || subject.trim().length < 3 || message.trim().length < 10
          }
          accessibilityRole="button"
          style={{
            backgroundColor: colors.primary,
            padding: 16,
            borderRadius: 8,
            opacity:
              busy || subject.trim().length < 3 || message.trim().length < 10
                ? 0.5
                : 1,
          }}
          onPress={async () => {
            setBusy(true);
            setError('');
            setNotice('');
            try {
              const result = await supabase.rpc(
                'create_customer_support_ticket',
                { p_subject: subject.trim(), p_message: message.trim() },
              );
              if (result.error) throw result.error;
              setSubject('');
              setMessage('');
              setNotice('Ticket submitted. Replies will appear below.');
              setRefresh(v => v + 1);
            } catch {
              setError(
                'Could not submit your ticket. Please try again shortly.',
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text
              style={{
                color: colors.onPrimary,
                textAlign: 'center',
                fontWeight: '700',
              }}
            >
              Submit ticket
            </Text>
          )}
        </TouchableOpacity>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Text style={{ color: colors.text, fontWeight: '700' }}>
            Your tickets
          </Text>
          <TouchableOpacity
            onPress={() => setRefresh(v => v + 1)}
            style={{ padding: 12 }}
          >
            <Text style={{ color: colors.text }}>Refresh</Text>
          </TouchableOpacity>
        </View>
        {tickets.map(ticket => (
          <View
            key={ticket.id}
            style={{
              backgroundColor: colors.surface,
              padding: 16,
              borderRadius: 8,
              gap: 8,
            }}
          >
            <Text style={{ color: colors.text, fontWeight: '700' }}>
              {ticket.subject}
            </Text>
            <Text style={{ color: colors.subText }}>{ticket.status}</Text>
            <Text style={{ color: colors.text }}>
              {ticket.response || 'Awaiting a response from our support team.'}
            </Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
