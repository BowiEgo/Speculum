plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }

android {
  namespace = "com.speculum.reader"
  compileSdk = 34
  defaultConfig {
    // 保留旧 applicationId，确保覆盖安装时可继承原有书架、笔记与备份
    applicationId = "com.scholium.reader"
    minSdk = 24
    targetSdk = 34
    versionCode = 1
    versionName = "0.1.0"
  }
  buildTypes {
    release {
      isMinifyEnabled = false
      signingConfig = signingConfigs.getByName("debug")
    }
  }
  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
  kotlinOptions { jvmTarget = "17" }
}

dependencies {
  implementation("androidx.appcompat:appcompat:1.7.0")
  implementation("androidx.core:core-ktx:1.13.1")
  implementation("androidx.webkit:webkit:1.11.0")
}
