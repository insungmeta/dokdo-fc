from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select, WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
opt=webdriver.ChromeOptions()
opt.add_argument('--headless=new')
opt.add_argument('--no-sandbox')
opt.add_argument('--disable-dev-shm-usage')
driver=webdriver.Chrome(options=opt)
try:
    for lang,width in [('ko',390),('en',1280)]:
        driver.set_window_size(width,900)
        driver.get('http://127.0.0.1:8914/index.html?lang='+lang+'#overview')
        w=WebDriverWait(driver,30)
        w.until(lambda d:not d.find_element(By.ID,'djHomePlayer').get_attribute('disabled'))
        assert driver.find_element(By.CSS_SELECTOR,'.dj-home-link strong').text=='MY CAREER'
        assert len(driver.find_elements(By.CSS_SELECTOR,'.dj-home-card'))==1
        assert driver.execute_script("const c=document.querySelector('.dj-home-card'),p=document.querySelector('.dj-home-picker'),l=document.querySelector('.dj-home-link');return p.parentElement===c&&l.parentElement===c&&getComputedStyle(p).borderTopWidth==='0px'&&getComputedStyle(l).borderTopWidth==='0px'&&c.scrollWidth<=c.clientWidth+2")
        Select(driver.find_element(By.ID,'djHomePlayer')).select_by_index(1)
        w.until(lambda d:d.current_url.endswith('#dokdoJourney'))
        w.until(EC.visibility_of_element_located((By.ID,'dokdoJourney')))
        assert driver.find_element(By.CSS_SELECTOR,'[data-squad-view="journey"]').get_attribute('aria-pressed')=='true'
        assert driver.find_element(By.CSS_SELECTOR,'[data-squad-view="journey"]').text=='MY CAREER'
        assert driver.find_element(By.CSS_SELECTOR,'#dokdoJourney h3').text=='MY CAREER'
        assert Select(driver.find_element(By.ID,'djPlayer')).first_selected_option.get_attribute('value')
        driver.get('http://127.0.0.1:8914/index.html?lang='+lang+'#dokdoJourney')
        w=WebDriverWait(driver,30)
        w.until(EC.visibility_of_element_located((By.ID,'dokdoJourney')))
        p=Select(driver.find_element(By.ID,'djPlayer'))
        assert len(p.options)>2
        p.select_by_index(1)
        w.until(lambda d:len(d.find_elements(By.CSS_SELECTOR,'#djPersonal .dj-cards'))>0)
        assert not driver.find_elements(By.ID,'djKind')
        assert not driver.find_elements(By.ID,'djLimit')
        assert not driver.find_element(By.ID,'djCompareFold').get_attribute('open')
        summary=driver.find_element(By.CSS_SELECTOR,'#djCompareFold summary')
        driver.execute_script("arguments[0].scrollIntoView({block:'center',behavior:'instant'})",summary)
        w.until(lambda d:d.execute_script('const r=arguments[0].getBoundingClientRect();return r.top>=0&&r.bottom<innerHeight-60',summary))
        summary.click()
        Select(driver.find_element(By.ID,'djOther')).select_by_index(2)
        w.until(EC.presence_of_element_located((By.CSS_SELECTOR,'#djPair table')))
        driver.execute_script("document.getElementById('djSave').click()")
        assert driver.execute_script("return !!localStorage.getItem('dfc.journey.v1')")
        driver.refresh()
        w.until(EC.visibility_of_element_located((By.ID,'djPlayer')))
        assert Select(driver.find_element(By.ID,'djPlayer')).first_selected_option.get_attribute('value')
        driver.execute_script("document.getElementById('djClear').click()")
        assert driver.execute_script("return localStorage.getItem('dfc.journey.v1')") is None
        assert driver.execute_script("const e=document.getElementById('dokdoJourney');return e.scrollWidth<=e.clientWidth+2")
        print('RECORD_LAB_BROWSER_OK',lang,width)
finally:
    driver.quit()
