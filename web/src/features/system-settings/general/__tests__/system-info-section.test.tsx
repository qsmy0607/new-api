/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'

import { api } from '@/lib/api'

import { SystemInfoSection } from '../system-info-section'

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useBlocker: () => ({ status: 'idle' }),
}))

const contactQRCodeURL = '/api/contact/qr-code/15b2e26fd23642f08725765dfe16f042'

function renderSystemInfoSection() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  render(
    <QueryClientProvider client={queryClient}>
      <SystemInfoSection
        defaultValues={{
          SystemName: 'Example',
          ServerAddress: 'https://example.com',
          TaskPublicAddress: 'https://example.com/tasks',
          Logo: '',
          Footer: '',
          About: '',
          HomePageContent: '',
          ContactEmail: '',
          ContactWechatQRCodeURL: '',
          general_setting: { docs_link: '' },
          legal: { user_agreement: '', privacy_policy: '' },
        }}
      />
    </QueryClientProvider>
  )

  return queryClient
}

afterEach(() => {
  vi.restoreAllMocks()
})

test('uploading a valid QR image stores its URL and shows a preview', async () => {
  const user = userEvent.setup()
  const post = vi.spyOn(api, 'post').mockResolvedValue({
    data: { success: true, data: { url: contactQRCodeURL } },
  } as never)
  const queryClient = renderSystemInfoSection()
  const file = new File(['png data'], 'contact.png', { type: 'image/png' })

  await user.upload(screen.getByLabelText('WeChat Contact QR Code'), file)

  const preview = await screen.findByRole('img', {
    name: 'Contact QR code preview',
  })
  expect(preview).toHaveAttribute('src', contactQRCodeURL)

  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      '/api/option/contact-wechat-qrcode',
      expect.any(FormData)
    )
  )
  const uploadForm = post.mock.calls[0]?.[1] as FormData
  expect(uploadForm.get('file')).toMatchObject({
    name: 'contact.png',
    type: 'image/png',
  })

  queryClient.clear()
})

test('rejecting an unsupported QR image keeps the upload endpoint untouched', async () => {
  const post = vi.spyOn(api, 'post')
  const queryClient = renderSystemInfoSection()
  const fileInput = screen.getByLabelText('WeChat Contact QR Code')
  const file = new File(['text'], 'contact.txt', { type: 'text/plain' })

  fireEvent.change(fileInput, { target: { files: [file] } })

  expect(
    await screen.findByText('Please upload a PNG, JPEG, or WebP image.')
  ).toBeVisible()
  expect(post).not.toHaveBeenCalled()

  queryClient.clear()
})
