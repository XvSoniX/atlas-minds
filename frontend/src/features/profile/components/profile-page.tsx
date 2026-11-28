import { AppShell } from '@/components/shared'
import { ProtectedRoute } from '@/features/auth'
import { ProfileForm } from './profile-form'
import { ProfileCard } from './profile-card'
import { useProfile } from '../hooks/use-profile'

export function ProfilePage() {
  const { profile, isLoading, saveProfile } = useProfile()

  return (
    <ProtectedRoute redirectTo="/login">
      <AppShell
        title="پروفایل و پرونده دانش‌آموز"
        rightPanel={<ProfileCard profile={profile} isLoading={isLoading} />}
      >
        <div className="space-y-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              مدیریت و تکمیل پرونده فردی
            </h2>
            <p className="text-xs text-muted-foreground">
              مشخصات ثبت‌شده در این بخش مستقیماً در کالیبراسیون سؤالات انطباقی (3PL IRT) و صدور
              کارنامه تحلیلی استفاده خواهند شد.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {profile ? (
              <ProfileForm
                key={profile.id}
                initialProfile={profile}
                onSave={async (data) => {
                  await saveProfile(data)
                }}
                isLoading={isLoading}
              />
            ) : (
              <ProfileForm
                initialProfile={null}
                onSave={async (data) => {
                  await saveProfile(data)
                }}
                isLoading={isLoading}
              />
            )}

            <div className="space-y-4">
              <ProfileCard profile={profile} isLoading={isLoading} />
            </div>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  )
}
