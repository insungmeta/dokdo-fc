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
        base='http://127.0.0.1:8914/index.html?lang='+lang
        driver.get(base+'#overview')
        w=WebDriverWait(driver,40)
        w.until(EC.visibility_of_element_located((By.CSS_SELECTOR,'#dfcVisualFlow .iv-flow')))
        assert len(driver.find_elements(By.CSS_SELECTOR,'#dfcVisualFlow .iv-match-col'))==10
        assert driver.find_element(By.CSS_SELECTOR,'.iv-unified-form #dfcVisualFlow .iv-form-summary').is_displayed()
        assert not driver.find_element(By.CSS_SELECTOR,'.iv-unified-form .division-form').is_displayed()
        assert driver.execute_script("const e=document.querySelector('#dfcVisualFlow');return e.scrollWidth<=e.clientWidth+2")
        w.until(lambda d:not d.find_element(By.ID,'djHomePlayer').get_attribute('disabled'))
        Select(driver.find_element(By.ID,'djHomePlayer')).select_by_value('dududada3472')
        w.until(EC.visibility_of_element_located((By.CSS_SELECTOR,'#djPersonal .iv-rates')))
        assert '439' in driver.find_element(By.ID,'djPersonal').text
        assert '317' in driver.find_element(By.CSS_SELECTOR,'#djPersonal .iv-career-hero').text
        assert driver.find_element(By.CSS_SELECTOR,'#djPersonal .iv-career-trend').is_displayed()
        assert driver.find_element(By.CSS_SELECTOR,'#djPersonal .iv-milestone svg').is_displayed()
        assert driver.execute_script("return getComputedStyle(document.documentElement).getPropertyValue('--dfc-premium').trim()==='1'")
        assert driver.execute_script("return getComputedStyle(document.documentElement).getPropertyValue('--dfc-studio').trim()==='2'")
        assert driver.execute_script("const selectors=['#app-home .division-digit','#clubRatingValue','#app-home .dfc-summary-stat .metric b','#app-home .home-leader strong','#players .star .hero-number','#djPersonal .iv-career-main b','#leaderRows .amount'];const es=selectors.map(s=>document.querySelector(s));return es.every(e=>e&&getComputedStyle(e).fontFamily===getComputedStyle(document.body).fontFamily&&getComputedStyle(e).fontStyle==='normal')")
        assert driver.execute_script("return Array.from(document.querySelectorAll('#djPersonal .iv-milestone')).every(e=>Number(e.dataset.milestoneNext)>Number(e.dataset.milestoneCurrent))")
        assert driver.find_elements(By.CSS_SELECTOR,'#djPersonal [data-milestone-current=\"439\"][data-milestone-next=\"450\"]')
        assert driver.find_elements(By.CSS_SELECTOR,'#djPersonal [data-milestone-current=\"244\"][data-milestone-next=\"250\"]')
        assert driver.execute_script("const e=document.querySelector('#dokdoJourney');return e.scrollWidth<=e.clientWidth+2")
        assert '76%' in driver.find_element(By.CSS_SELECTOR,'#djPersonal .iv-rates').text
        assert driver.find_elements(By.CSS_SELECTOR,'#djPersonal .iv-advanced')
        assert not driver.find_element(By.CSS_SELECTOR,'#djPersonal .iv-advanced').get_attribute('open')
        assert driver.find_element(By.CSS_SELECTOR,'#djPersonal .iv-trend-compare').is_displayed()
        driver.execute_script("document.querySelector('#djPersonal .iv-advanced').open=true")
        assert len(driver.find_elements(By.CSS_SELECTOR,'#djPersonal .iv-event-coverage'))==1
        assert '188 / 193' in driver.find_element(By.CSS_SELECTOR,'#djPersonal .iv-event-coverage').text
        assert '9.57' in driver.find_element(By.CSS_SELECTOR,'#djPersonal .iv-event-grid').text
        driver.get(base+'#players')
        w.until(EC.visibility_of_element_located((By.CSS_SELECTOR,'#leaderRows .iv-ranking-row .iv-rank-rail')))
        assert '244' in driver.find_element(By.CSS_SELECTOR,'#leaderRows .iv-ranking-row').text
        driver.execute_script("document.querySelector('[data-leader=rating]').click()")
        assert driver.find_elements(By.CSS_SELECTOR,'#leaderRows .iv-ranking-row .iv-rank-rail')
        assert driver.execute_script("const e=document.querySelector('#leaderRows');return e.scrollWidth<=e.clientWidth+2")
        driver.execute_script("document.querySelector('[data-leader=cards]').click()")
        assert driver.find_elements(By.CSS_SELECTOR,'#leaderRows .iv-card-rail')
        driver.get(base+'#matches')
        w.until(EC.visibility_of_element_located((By.CSS_SELECTOR,'#matchList [data-game]')))
        driver.execute_script("document.querySelector('#matchList [data-game]').click()")
        w.until(EC.visibility_of_element_located((By.ID,'matchReviewPanel')))
        assert len(driver.find_elements(By.CSS_SELECTOR,'#compareRows .iv-pair'))==5
        assert len(driver.find_elements(By.CSS_SELECTOR,'#matchOverview .iv-review-rate'))==3
        assert driver.execute_script("const a=document.querySelector('#matchAnalysis'),b=document.querySelector('#matchPlayerSection');return !!(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING)&&a.getBoundingClientRect().bottom<=b.getBoundingClientRect().top+2")
        assert not driver.find_elements(By.CSS_SELECTOR,'#axMatch .ax-player')
        assert driver.execute_script("const e=document.querySelector('#matchAnalysis');return e.scrollWidth<=e.clientWidth+2")
        assert driver.find_element(By.ID,'ownRosterPanel').is_displayed()
        driver.get(base+'#rivalry')
        w.until(EC.visibility_of_element_located((By.CSS_SELECTOR,'#h2hLine .iv-segments')))
        driver.get(base+'#more')
        w.until(EC.visibility_of_element_located((By.CSS_SELECTOR,'#teamPeriodBody .iv-pairs')))
        w.until(EC.visibility_of_element_located((By.CSS_SELECTOR,'#dfcAdvancedTeam .iv-advanced summary')))
        assert driver.find_element(By.CSS_SELECTOR,'#dfcAdvancedTeam .iv-sessions summary').is_displayed()
        print('VISUAL_BROWSER_OK',lang,width)
finally:
    driver.quit()
