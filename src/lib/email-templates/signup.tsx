import * as React from 'react'

import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from '@react-email/components'

interface SignupEmailProps {
  siteName: string
  recipient: string
  token: string
}

export const SignupEmail = ({
  siteName,
  recipient,
  token,
}: SignupEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your {siteName} verification code: {token}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Confirm your email</Heading>
        <Text style={text}>
          Welcome to <strong>{siteName}</strong>! Use the verification code below
          to confirm <strong>{recipient}</strong> and finish creating your account.
        </Text>
        <Section style={codeBox}>
          <Text style={codeText}>{token}</Text>
        </Section>
        <Text style={text}>
          This code expires in 60 minutes. Enter it in the signup window where
          you started creating your account.
        </Text>
        <Text style={footer}>
          If you didn't create an account, you can safely ignore this email.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default SignupEmail

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px 28px', maxWidth: '480px' }
const h1 = {
  fontSize: '22px',
  fontWeight: 'bold' as const,
  color: '#0b1020',
  margin: '0 0 18px',
}
const text = {
  fontSize: '14px',
  color: '#55575d',
  lineHeight: '1.6',
  margin: '0 0 20px',
}
const codeBox = {
  background: '#0b1020',
  borderRadius: '10px',
  padding: '18px 0',
  textAlign: 'center' as const,
  margin: '0 0 24px',
}
const codeText = {
  fontFamily: 'Menlo, Consolas, monospace',
  fontSize: '32px',
  fontWeight: 'bold' as const,
  letterSpacing: '10px',
  color: '#22d3ee',
  margin: 0,
}
const footer = { fontSize: '12px', color: '#999999', margin: '24px 0 0' }
