<template>
  <div
    class="w-full max-w-md border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100">
    <div v-if="!sent && auth.googleLogin" class="mb-4 space-y-4">
      <button
        class="w-full rounded-md border border-neutral-300 bg-white px-4 py-2 text-neutral-900 transition disabled:cursor-not-allowed disabled:opacity-70 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
        :disabled="isRedirecting" type="button" @click="signInWithGoogle">
        {{ isRedirecting ? 'Redirecting…' : 'Continue with Google' }}
      </button>
      <p class="text-center text-xs text-neutral-500">
        or
      </p>
    </div>
    <form v-if="sent" class="space-y-4" @submit.prevent="verifyToken">
      <h1 class="text-lg font-semibold">
        Check your email
      </h1>
      <p class="font-bold">
        Login using the magic link sent to {{ email }}.
      </p>
      <div class="space-y-2">
        <div>
          Or enter the token received in your email.
        </div>
        <input id="token" v-model="token" type="text" placeholder="Token" autocomplete="off"
          class="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-neutral-900 placeholder:text-neutral-400 shadow-sm outline-none transition focus:border-neutral-400 focus:ring-2 focus:ring-neutral-200 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 dark:focus:border-neutral-600 dark:focus:ring-neutral-700">
        <button
          class="w-full rounded-md bg-neutral-900 px-4 py-2 text-white transition disabled:cursor-not-allowed disabled:opacity-70 dark:bg-neutral-100 dark:text-neutral-900"
          :disabled="isVerifying || !token" type="submit">
          Verify
        </button>
        <p v-if="errorMessage" class="text-sm text-red-600 dark:text-red-400">
          {{ errorMessage }}
        </p>
      </div>
      <p class="text-sm">
        Did not receive an email?
        <button class="text-blue-500" @click="resend">
          Resend
        </button>
      </p>
    </form>
    <form v-else class="space-y-4" @submit.prevent="signInWithMagicLink">
      <h1 class="text-lg font-semibold">
        Log in using email
      </h1>

      <div class="space-y-2">
        <input id="email" v-model="email" type="email" placeholder="your@email.com" autocomplete="email"
          class="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-neutral-900 placeholder:text-neutral-400 shadow-sm outline-none transition focus:border-neutral-400 focus:ring-2 focus:ring-neutral-200 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 dark:focus:border-neutral-600 dark:focus:ring-neutral-700"
          :class="{ 'border-red-500 focus:border-red-500 focus:ring-red-200 dark:border-red-500': email && !isValidEmail }">
        <!-- <p
        v-if="email && !isValidEmail"
        class="text-xs text-red-600 dark:text-red-400"
      >
        Enter a valid email address.
      </p> -->
      </div>

      <button
        class="w-full rounded-md bg-neutral-900 px-4 py-2 text-white transition disabled:cursor-not-allowed disabled:opacity-70 dark:bg-neutral-100 dark:text-neutral-900"
        :disabled="isLoading || !isValidEmail" type="submit">
        {{ isLoading ? 'Sending…' : 'Continue with email' }}
      </button>

      <p class="text-xs">
        You can use the link in your email or a one-time token to log in.
      </p>
      <p v-if="errorMessage" class="text-sm text-red-600 dark:text-red-400">
        {{ errorMessage }}
      </p>
    </form>
  </div>
</template>

<script setup lang="ts">
import { safeInternalPath } from '#layers/auth/shared/safeInternalPath'

const { client, fetchSession } = useAuth()
const route = useRoute()

const email = ref('')
const isLoading = ref(false)
const sent = ref(false)
const errorMessage = ref('')
const token = ref('')
const isVerifying = ref(false)
const isRedirecting = ref(false)
const { public: { auth } } = useRuntimeConfig()

const redirectTo = computed(() => {
  const value = route.query.redirect
  if (typeof value !== 'string')
    return ''
  return safeInternalPath(value, '')
})

const isValidEmail = computed(() => {
  const value = email.value.trim()
  if (!value) return false
  const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return pattern.test(value)
})

const signInWithMagicLink = async () => {
  if (!isValidEmail.value) {
    errorMessage.value = 'Enter a valid email address.'
    return
  }
  isLoading.value = true
  errorMessage.value = ''
  const { error } = await client.signIn.magicLink({
    email: email.value,
    callbackURL: redirectTo.value || auth.redirectUserTo,
    newUserCallbackURL: redirectTo.value || auth.redirectNewUserTo || auth.redirectUserTo,
    errorCallbackURL: auth.redirectErrorTo,
  })
  if (error) {
    errorMessage.value = error.message || 'Failed to send email'
  }
  else {
    sent.value = true
  }
  isLoading.value = false
}

const signInWithGoogle = async () => {
  isRedirecting.value = true
  errorMessage.value = ''
  // On success the client navigates to Google, so the page unloads.
  const { error } = await client.signIn.social({
    provider: 'google',
    callbackURL: redirectTo.value || auth.redirectUserTo,
    newUserCallbackURL: redirectTo.value || auth.redirectNewUserTo || auth.redirectUserTo,
    // The error page names the provider if sign-in fails
    errorCallbackURL: `${auth.redirectErrorTo}?provider=google`,
  })
  if (error) {
    errorMessage.value = error.message || 'Failed to start Google login'
    isRedirecting.value = false
  }
}

const verifyToken = async () => {
  if (!token.value) return
  isVerifying.value = true
  errorMessage.value = ''
  try {
    await $fetch('/api/auth/magic-link-verify', {
      method: 'POST',
      body: {
        token: token.value,
      },
    })
    await fetchSession()
    navigateTo(redirectTo.value || auth.redirectUserTo)
  }
  catch (error: any) {
    errorMessage.value = getErrorMessage(error) || 'Invalid or expired token'
  }
  isVerifying.value = false
}

const resend = async () => {
  sent.value = false
  token.value = ''
  errorMessage.value = ''
}
</script>
